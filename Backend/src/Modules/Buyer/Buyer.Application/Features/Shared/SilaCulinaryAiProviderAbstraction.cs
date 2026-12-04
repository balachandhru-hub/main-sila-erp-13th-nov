using System.Diagnostics;
using System.Text.Json;
using Buyer.Domain.Common;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using SharedKernel.Integration.Services;

namespace Buyer.Application.Features.Shared
{
    public interface ISilaCulinaryAiProviderGateway
    {
        Task<SilaCulinaryAiConnectionTestResultDto> TestConnectionAsync(
            SilaCulinaryAiConfiguration config,
            SilaCulinaryAiConnectionTestRequestDto request,
            CancellationToken cancellationToken);
    }

    /// <summary>
    /// Phase 0 provider abstraction: validates tenant privacy policies, decrypts credentials server-side only,
    /// performs authorized connection/model-availability checks, and never sends tenant recipes or fabricates results.
    /// </summary>
    public class SilaCulinaryAiProviderGateway : ISilaCulinaryAiProviderGateway
    {
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly IIntegrationCredentialProtector _protector;

        public SilaCulinaryAiProviderGateway(
            IHttpClientFactory httpClientFactory,
            IIntegrationCredentialProtector protector)
        {
            _httpClientFactory = httpClientFactory;
            _protector = protector;
        }

        public async Task<SilaCulinaryAiConnectionTestResultDto> TestConnectionAsync(
            SilaCulinaryAiConfiguration config,
            SilaCulinaryAiConnectionTestRequestDto request,
            CancellationToken cancellationToken)
        {
            string provider = (request.Provider ?? SilaCulinaryAiSettings.MODE_LOCAL).Trim().ToUpperInvariant();
            DateTime now = DateTime.UtcNow;

            if (provider == SilaCulinaryAiSettings.MODE_LOCAL)
            {
                if (!config.LocalEnabled)
                {
                    return Failed(provider, "PROVIDER_DISABLED", "Local AI is currently disabled in Culinary AI Engine Setup.", now);
                }

                string? endpoint = !string.IsNullOrWhiteSpace(request.LocalEndpointOverride)
                    ? request.LocalEndpointOverride.Trim()
                    : config.LocalEndpoint?.Trim();
                if (string.IsNullOrWhiteSpace(endpoint) || !Uri.TryCreate(endpoint, UriKind.Absolute, out Uri? baseUri)
                    || (baseUri.Scheme != Uri.UriSchemeHttp && baseUri.Scheme != Uri.UriSchemeHttps))
                {
                    return Failed(provider, "INVALID_ENDPOINT", "Provide a valid http/https URL for the Local AI endpoint.", now);
                }

                return await TestLocalAsync(baseUri, config.LocalModel, config.RequestTimeoutSeconds, now, cancellationToken);
            }

            if (provider == SilaCulinaryAiSettings.MODE_GEMINI)
            {
                bool allowExternal = request.AllowExternalAiOverride ?? config.AllowExternalAi;
                bool geminiEnabled = request.ProviderEnabledOverride ?? config.GeminiEnabled;
                if (!allowExternal)
                {
                    return Failed(
                        provider,
                        "EXTERNAL_AI_DISABLED",
                        "External AI providers are blocked by tenant privacy policy. Turn on Tenant External AI Consent, then Test Gemini again (Save to keep the consent).",
                        now);
                }
                if (!geminiEnabled)
                {
                    return Failed(provider, "PROVIDER_DISABLED", "Gemini provider is disabled. Enable Gemini provider, then retry the test.", now);
                }
                string? apiKey = FirstNonEmpty(request.ApiKeyOverride, UnprotectOrNull(config.ProtectedGeminiApiKey));
                if (string.IsNullOrWhiteSpace(apiKey))
                {
                    return Failed(provider, "MISSING_CREDENTIALS", "No Gemini API credential is available. Paste a key in AI Setup (or Save one), then retry.", now);
                }
                SilaCulinaryAiConnectionTestResultDto geminiResult = await TestGeminiAsync(
                    apiKey, config.RequestTimeoutSeconds, now, cancellationToken);
                if (geminiResult.Success && string.IsNullOrWhiteSpace(geminiResult.ModelChecked))
                {
                    geminiResult.ModelChecked = !string.IsNullOrWhiteSpace(request.ModelOverride)
                        ? request.ModelOverride.Trim()
                        : (config.GeminiModel ?? "gemini-3.5-flash-lite");
                }
                return geminiResult;
            }

            if (provider == SilaCulinaryAiSettings.MODE_CLAUDE)
            {
                bool allowExternal = request.AllowExternalAiOverride ?? config.AllowExternalAi;
                bool claudeEnabled = request.ProviderEnabledOverride ?? config.ClaudeEnabled;
                if (!allowExternal)
                {
                    return Failed(
                        provider,
                        "EXTERNAL_AI_DISABLED",
                        "External AI providers are blocked by tenant privacy policy. Turn on Tenant External AI Consent, then Test Claude again (Save to keep the consent).",
                        now);
                }
                if (!claudeEnabled)
                {
                    return Failed(provider, "PROVIDER_DISABLED", "Claude provider is disabled. Enable Claude provider, then retry the test.", now);
                }
                string? apiKey = FirstNonEmpty(request.ApiKeyOverride, UnprotectOrNull(config.ProtectedClaudeApiKey));
                if (string.IsNullOrWhiteSpace(apiKey))
                {
                    return Failed(provider, "MISSING_CREDENTIALS", "No Claude API credential is available. Paste a key in AI Setup (or Save one), then retry.", now);
                }
                return await TestClaudeAsync(apiKey, config.RequestTimeoutSeconds, now, cancellationToken);
            }

            return Failed(provider, "INVALID_PROVIDER", "Unsupported provider. Choose LOCAL, GEMINI, or CLAUDE.", now);
        }

        private string? UnprotectOrNull(string? encrypted)
        {
            if (string.IsNullOrWhiteSpace(encrypted)) return null;
            try
            {
                return _protector.Unprotect(encrypted);
            }
            catch
            {
                return null;
            }
        }

        private async Task<SilaCulinaryAiConnectionTestResultDto> TestLocalAsync(
            Uri baseUri, string? expectedModel, int timeoutSeconds, DateTime now, CancellationToken cancellationToken)
        {
            HttpClient client = _httpClientFactory.CreateClient(Common.HTTP_CLIENT_CULINARY_AI);
            using CancellationTokenSource cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(TimeSpan.FromSeconds(Math.Clamp(timeoutSeconds, 5, 30)));
            Stopwatch sw = Stopwatch.StartNew();

            string baseStr = baseUri.ToString().TrimEnd('/');
            // Probe Ollama /api/tags first, then generic /health
            foreach (string probe in new[] { $"{baseStr}/api/tags", $"{baseStr}/health" })
            {
                try
                {
                    using HttpResponseMessage response = await client.GetAsync(probe, cts.Token);
                    if (response.IsSuccessStatusCode)
                    {
                        sw.Stop();
                        string body = await response.Content.ReadAsStringAsync(cts.Token);
                        List<string> models = ExtractModelNames(body);
                        bool modelMatched = string.IsNullOrWhiteSpace(expectedModel)
                            || models.Count == 0
                            || models.Any(m => m.Contains(expectedModel.Trim(), StringComparison.OrdinalIgnoreCase));
                        string msg = modelMatched
                            ? $"Local endpoint reachable at {baseStr}."
                            : $"Local endpoint reachable at {baseStr}, but configured model '{expectedModel}' was not listed.";
                        return new SilaCulinaryAiConnectionTestResultDto
                        {
                            Provider = SilaCulinaryAiSettings.MODE_LOCAL,
                            Success = true,
                            StatusCode = modelMatched ? "CONNECTED" : "MODEL_NOT_FOUND",
                            Message = msg,
                            LatencyMs = (int)sw.ElapsedMilliseconds,
                            TestedAtUtc = now,
                            AvailableModels = models
                        };
                    }
                }
                catch (Exception) when (!cts.IsCancellationRequested)
                {
                    // Try next probe path.
                }
                catch (Exception ex)
                {
                    sw.Stop();
                    return Failed(SilaCulinaryAiSettings.MODE_LOCAL, "CONNECTION_FAILED",
                        $"Local endpoint {baseStr} could not be reached: {ex.Message}", now, (int)sw.ElapsedMilliseconds);
                }
            }

            sw.Stop();
            return Failed(SilaCulinaryAiSettings.MODE_LOCAL, "CONNECTION_FAILED",
                $"Local endpoint {baseStr} did not return success on /api/tags or /health.", now, (int)sw.ElapsedMilliseconds);
        }

        private async Task<SilaCulinaryAiConnectionTestResultDto> TestGeminiAsync(
            string apiKey, int timeoutSeconds, DateTime now, CancellationToken cancellationToken)
        {
            string sanitized = SanitizeApiKey(apiKey);
            if (string.IsNullOrWhiteSpace(sanitized))
            {
                return Failed(SilaCulinaryAiSettings.MODE_GEMINI, "MISSING_CREDENTIALS",
                    "Gemini API key is empty after cleanup. Paste a Google AI Studio key (usually starts with AIza).", now);
            }

            HttpClient client = _httpClientFactory.CreateClient(Common.HTTP_CLIENT_CULINARY_AI);
            using CancellationTokenSource cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(TimeSpan.FromSeconds(Math.Clamp(timeoutSeconds, 5, 45)));
            Stopwatch sw = Stopwatch.StartNew();

            try
            {
                // Prefer query-string auth — Google Generative Language listModels accepts ?key=
                // more reliably than x-goog-api-key for API-key credentials from AI Studio.
                string url =
                    "https://generativelanguage.googleapis.com/v1beta/models?pageSize=20&key="
                    + Uri.EscapeDataString(sanitized);
                using HttpRequestMessage req = new(HttpMethod.Get, url);
                using HttpResponseMessage response = await client.SendAsync(req, cts.Token);
                string body = await response.Content.ReadAsStringAsync(cts.Token);
                sw.Stop();
                if (!response.IsSuccessStatusCode)
                {
                    string detail = ExtractProviderHttpError(body, (int)response.StatusCode, "Gemini");
                    string hint = sanitized.StartsWith("AIza", StringComparison.Ordinal)
                        ? detail
                        : detail + " Tip: Google AI Studio keys usually start with AIza — re-paste the full key and Save, then Test again.";
                    return Failed(
                        SilaCulinaryAiSettings.MODE_GEMINI,
                        response.StatusCode == System.Net.HttpStatusCode.Unauthorized
                        || response.StatusCode == System.Net.HttpStatusCode.Forbidden
                            ? "INVALID_CREDENTIALS"
                            : "CONNECTION_FAILED",
                        hint,
                        now,
                        (int)sw.ElapsedMilliseconds);
                }
                return new SilaCulinaryAiConnectionTestResultDto
                {
                    Provider = SilaCulinaryAiSettings.MODE_GEMINI,
                    Success = true,
                    StatusCode = "CONNECTED",
                    Message = "Gemini API key validated via model list endpoint.",
                    LatencyMs = (int)sw.ElapsedMilliseconds,
                    TestedAtUtc = now,
                    AvailableModels = ExtractModelNames(body)
                };
            }
            catch (Exception ex)
            {
                sw.Stop();
                return Failed(SilaCulinaryAiSettings.MODE_GEMINI, "CONNECTION_FAILED",
                    $"Gemini connection check failed: {ex.Message}", now, (int)sw.ElapsedMilliseconds);
            }
        }

        private async Task<SilaCulinaryAiConnectionTestResultDto> TestClaudeAsync(
            string apiKey, int timeoutSeconds, DateTime now, CancellationToken cancellationToken)
        {
            HttpClient client = _httpClientFactory.CreateClient(Common.HTTP_CLIENT_CULINARY_AI);
            using CancellationTokenSource cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(TimeSpan.FromSeconds(Math.Clamp(timeoutSeconds, 5, 30)));
            Stopwatch sw = Stopwatch.StartNew();

            try
            {
                string sanitized = SanitizeApiKey(apiKey);
                using HttpRequestMessage req = new(HttpMethod.Get, "https://api.anthropic.com/v1/models");
                req.Headers.Add("x-api-key", sanitized);
                req.Headers.Add("anthropic-version", "2023-06-01");
                using HttpResponseMessage response = await client.SendAsync(req, cts.Token);
                string body = await response.Content.ReadAsStringAsync(cts.Token);
                sw.Stop();
                if (!response.IsSuccessStatusCode)
                {
                    return Failed(
                        SilaCulinaryAiSettings.MODE_CLAUDE,
                        "CONNECTION_FAILED",
                        ExtractProviderHttpError(body, (int)response.StatusCode, "Claude"),
                        now,
                        (int)sw.ElapsedMilliseconds);
                }
                return new SilaCulinaryAiConnectionTestResultDto
                {
                    Provider = SilaCulinaryAiSettings.MODE_CLAUDE,
                    Success = true,
                    StatusCode = "CONNECTED",
                    Message = "Anthropic Claude API key validated via model list endpoint.",
                    LatencyMs = (int)sw.ElapsedMilliseconds,
                    TestedAtUtc = now,
                    AvailableModels = ExtractModelNames(body)
                };
            }
            catch (Exception ex)
            {
                sw.Stop();
                return Failed(SilaCulinaryAiSettings.MODE_CLAUDE, "CONNECTION_FAILED",
                    $"Claude connection check failed: {ex.Message}", now, (int)sw.ElapsedMilliseconds);
            }
        }

        private static List<string> ExtractModelNames(string json)
        {
            List<string> names = new();
            try
            {
                using JsonDocument doc = JsonDocument.Parse(json);
                JsonElement root = doc.RootElement;
                foreach (string prop in new[] { "models", "data" })
                {
                    if (root.TryGetProperty(prop, out JsonElement arr) && arr.ValueKind == JsonValueKind.Array)
                    {
                        foreach (JsonElement item in arr.EnumerateArray().Take(12))
                        {
                            if (item.TryGetProperty("name", out JsonElement n) && n.GetString() is string ns)
                                names.Add(ns);
                            else if (item.TryGetProperty("id", out JsonElement id) && id.GetString() is string ids)
                                names.Add(ids);
                        }
                    }
                }
            }
            catch
            {
                // Ignore non-JSON bodies (e.g. plain health checks).
            }
            return names;
        }

        private static string? FirstNonEmpty(params string?[] values)
        {
            foreach (string? value in values)
            {
                if (!string.IsNullOrWhiteSpace(value) && !SilaCulinaryAiSettings.IsMaskedPlaceholder(value))
                {
                    return SanitizeApiKey(value);
                }
            }
            return null;
        }

        private static string SanitizeApiKey(string? apiKey)
        {
            if (string.IsNullOrWhiteSpace(apiKey)) return string.Empty;
            string key = apiKey.Trim().Trim('"', '\'');
            if (key.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            {
                key = key[7..].Trim();
            }
            // Strip accidental whitespace/newlines from password-manager pastes.
            key = key.Replace("\r", string.Empty, StringComparison.Ordinal)
                .Replace("\n", string.Empty, StringComparison.Ordinal)
                .Replace("\t", string.Empty, StringComparison.Ordinal)
                .Replace(" ", string.Empty, StringComparison.Ordinal);
            return key;
        }

        private static string ExtractProviderHttpError(string body, int statusCode, string providerLabel)
        {
            try
            {
                using JsonDocument doc = JsonDocument.Parse(body);
                if (doc.RootElement.TryGetProperty("error", out JsonElement err))
                {
                    string? message = err.TryGetProperty("message", out JsonElement msgEl) ? msgEl.GetString() : null;
                    string? status = err.TryGetProperty("status", out JsonElement stEl) ? stEl.GetString() : null;
                    if (!string.IsNullOrWhiteSpace(message))
                    {
                        return string.IsNullOrWhiteSpace(status)
                            ? $"{providerLabel}: {message}"
                            : $"{providerLabel}: {message} ({status})";
                    }
                }
            }
            catch
            {
                // Non-JSON error bodies fall through to the generic message.
            }

            return $"{providerLabel} returned HTTP {statusCode}. Verify the API credential and that generativelanguage.googleapis.com is reachable.";
        }

        private static SilaCulinaryAiConnectionTestResultDto Failed(
            string provider, string code, string message, DateTime now, int latencyMs = 0) => new()
        {
            Provider = provider,
            Success = false,
            StatusCode = code,
            Message = message,
            LatencyMs = latencyMs,
            TestedAtUtc = now
        };
    }
}
