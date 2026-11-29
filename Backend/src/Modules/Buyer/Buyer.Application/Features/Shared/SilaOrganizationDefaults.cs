using Buyer.Domain.Dtos;

namespace Buyer.Application.Features.Shared
{
    /// <summary>
    /// Deterministic defaults of Location Master 2.1 that need no database call: the time zone of a country, and the generated
    /// organizational address and description. Company code, plant and parent references are never derived from anything but
    /// master data, so no model output takes part.
    /// </summary>
    public static class SilaOrganizationDefaults
    {
        public const string ORIGIN_DEFAULT = "DEFAULT";
        public const string ORIGIN_INHERITED = "INHERITED";
        public const string ORIGIN_MANUAL = "MANUAL";

        /// <summary>Countries with a single time zone. A country with several (US, CA, AU, BR, RU, MX, ID, CN...) is left out on purpose.</summary>
        private static readonly Dictionary<string, string> CountryTimeZones = new(StringComparer.OrdinalIgnoreCase)
        {
            ["AE"] = "Asia/Dubai", ["ARE"] = "Asia/Dubai",
            ["IN"] = "Asia/Kolkata", ["IND"] = "Asia/Kolkata",
            ["MY"] = "Asia/Kuala_Lumpur", ["MYS"] = "Asia/Kuala_Lumpur",
            ["SA"] = "Asia/Riyadh", ["SAU"] = "Asia/Riyadh",
            ["QA"] = "Asia/Qatar", ["QAT"] = "Asia/Qatar",
            ["KW"] = "Asia/Kuwait", ["KWT"] = "Asia/Kuwait",
            ["BH"] = "Asia/Bahrain", ["BHR"] = "Asia/Bahrain",
            ["OM"] = "Asia/Muscat", ["OMN"] = "Asia/Muscat",
            ["SG"] = "Asia/Singapore", ["SGP"] = "Asia/Singapore",
            ["TH"] = "Asia/Bangkok", ["THA"] = "Asia/Bangkok",
            ["LK"] = "Asia/Colombo", ["LKA"] = "Asia/Colombo",
            ["PK"] = "Asia/Karachi", ["PAK"] = "Asia/Karachi",
            ["BD"] = "Asia/Dhaka", ["BGD"] = "Asia/Dhaka",
            ["MV"] = "Indian/Maldives", ["MDV"] = "Indian/Maldives",
            ["JO"] = "Asia/Amman", ["JOR"] = "Asia/Amman",
            ["EG"] = "Africa/Cairo", ["EGY"] = "Africa/Cairo",
            ["GB"] = "Europe/London", ["GBR"] = "Europe/London",
            ["FR"] = "Europe/Paris", ["FRA"] = "Europe/Paris",
            ["DE"] = "Europe/Berlin", ["DEU"] = "Europe/Berlin",
            ["IT"] = "Europe/Rome", ["ITA"] = "Europe/Rome",
            ["ES"] = "Europe/Madrid", ["ESP"] = "Europe/Madrid",
            ["TR"] = "Europe/Istanbul", ["TUR"] = "Europe/Istanbul",
            ["JP"] = "Asia/Tokyo", ["JPN"] = "Asia/Tokyo",
            ["PH"] = "Asia/Manila", ["PHL"] = "Asia/Manila",
            ["VN"] = "Asia/Ho_Chi_Minh", ["VNM"] = "Asia/Ho_Chi_Minh"
        };

        /// <summary>The IANA time zone of a country with one zone; null when the country is unknown or has several.</summary>
        public static string? TimeZoneForCountry(string? country)
        {
            string key = (country ?? string.Empty).Trim();
            return key.Length > 0 && CountryTimeZones.TryGetValue(key, out string? zone) ? zone : null;
        }

        public static string PlantLabel(string? plantCode, string? plantName)
        {
            string code = (plantCode ?? string.Empty).Trim();
            if (code.Length == 0)
            {
                return string.Empty;
            }

            string name = (plantName ?? string.Empty).Trim();
            return name.Length > 0 && !string.Equals(name, code, StringComparison.OrdinalIgnoreCase) ? $"Plant {code} ({name})" : $"Plant {code}";
        }

        public static string StorageLabel(string? storageCode, string? storageName)
        {
            string code = (storageCode ?? string.Empty).Trim();
            if (code.Length == 0)
            {
                return string.Empty;
            }

            string name = (storageName ?? string.Empty).Trim();
            return name.Length > 0 && !string.Equals(name, code, StringComparison.OrdinalIgnoreCase) ? $"Storage Location {code} - {name}" : $"Storage Location {code}";
        }

        /// <summary>
        /// The generated organizational address: location name, property, plant and storage location, without empty parts and
        /// without a name repeated. A property is described by its own name and plant.
        /// </summary>
        public static string GenerateAddress(string? locationName, string? propertyName, string? plantLabel, string? storageLabel)
        {
            return Join(", ", locationName, propertyName, plantLabel, storageLabel);
        }

        /// <summary>The generated description: location name, property and plant.</summary>
        public static string GenerateDescription(string? locationName, string? propertyName, string? plantLabel)
        {
            return Join(" - ", locationName, propertyName, plantLabel);
        }

        private static string Join(string separator, params string?[] parts)
        {
            List<string> kept = new List<string>();
            foreach (string? part in parts)
            {
                string text = (part ?? string.Empty).Trim();
                if (text.Length == 0
                    || text.Equals("null", StringComparison.OrdinalIgnoreCase)
                    || text.Equals("undefined", StringComparison.OrdinalIgnoreCase)
                    || kept.Any(x => string.Equals(x, text, StringComparison.OrdinalIgnoreCase)))
                {
                    continue;
                }

                kept.Add(text);
            }

            return string.Join(separator, kept);
        }

        /// <summary>Reads the field origin map saved on a row ({"description":"MANUAL"}).</summary>
        public static Dictionary<string, string> ReadOrigins(string? json)
        {
            if (string.IsNullOrWhiteSpace(json))
            {
                return new Dictionary<string, string>();
            }

            try
            {
                return System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, string>>(json) ?? new Dictionary<string, string>();
            }
            catch (System.Text.Json.JsonException)
            {
                return new Dictionary<string, string>();
            }
        }

        public static string? WriteOrigins(Dictionary<string, string> origins)
        {
            Dictionary<string, string> kept = origins
                .Where(x => !string.IsNullOrWhiteSpace(x.Key) && (x.Value == ORIGIN_DEFAULT || x.Value == ORIGIN_INHERITED || x.Value == ORIGIN_MANUAL))
                .ToDictionary(x => x.Key, x => x.Value);
            return kept.Count == 0 ? null : System.Text.Json.JsonSerializer.Serialize(kept);
        }
    }
}
