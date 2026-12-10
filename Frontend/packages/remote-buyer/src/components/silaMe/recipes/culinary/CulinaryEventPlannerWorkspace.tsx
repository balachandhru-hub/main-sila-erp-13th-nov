import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardCheck,
  Copy,
  FolderOpen,
  LayoutDashboard,
  List,
  PanelsTopLeft,
  Repeat,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toastService } from "@vosox/shared-ui";
import {
  cancelCulinaryEvent,
  createCulinaryEvent,
  createCulinaryEventRevision,
  createCulinaryEventScenario,
  createEventFromTemplate,
  createMissingRecipeDraftFromMenuLine,
  decideCulinaryEventApproval,
  deleteCulinaryEventSession,
  downloadEventReportResult,
  duplicateCulinaryEvent,
  exportCulinaryEventReport,
  generateCulinaryAiMenu,
  getCulinaryCustomerMenuPreview,
  getCulinaryEvent,
  getCulinaryEventAllergenMatrix,
  getCulinaryEventMaterialPreview,
  getCulinaryEventPhase2BHandover,
  getCulinaryEventReadiness,
  getEventDashboard,
  listCulinaryEventRevisions,
  listCulinaryEvents,
  listCulinaryEventTemplates,
  optimizeCulinaryEventMenu,
  removeCulinaryMenuLine,
  saveCulinaryEventTemplate,
  searchPublishedCulinaryRecipes,
  selectCulinaryEventScenario,
  simulateCulinaryEvent,
  submitCulinaryEventForApproval,
  updateCulinaryEvent,
  upsertCulinaryEventSession,
  upsertCulinaryMenuLine,
  verifyCulinaryEventDietary,
  type SilaCulinaryAiMenuGenerateResult,
  type SilaCulinaryAllergenMatrixRow,
  type SilaCulinaryCustomerMenuPreview,
  type SilaCulinaryEvent,
  type SilaCulinaryEventDashboard,
  type SilaCulinaryEventReadiness,
  type SilaCulinaryEventRevision,
  type SilaCulinaryEventSimulationResult,
  type SilaCulinaryEventTemplate,
  type SilaCulinaryMaterialPreviewLine,
  type SilaCulinaryMenuLine,
  type SilaCulinaryMenuOptimizeResult,
  type SilaCulinaryPhase2BHandover,
  type SilaCulinaryPublishedRecipeSearchItem,
  type SilaCulinaryUpsertEventRequest,
} from "../../../../api/silaMe/silaCulinaryEventMenuApi";
import { getCulinaryPlannerContext } from "../../../../api/silaMe/silaCulinaryRecipesApi";
import { silaRecipeCulinaryPath, type CulinaryWorkspaceKind } from "../silaRecipeRoutes";
import CulinaryEventApprovalPackagePanel, {
  downloadApprovalPackageHtml,
  readinessTone,
} from "./CulinaryEventApprovalPackagePanel";
import {
  getCulinaryReconciliationDashboard,
  type SilaHistoricalLearningSnapshot,
} from "../../../../api/silaMe/silaCulinaryReconciliationApi";
import CulinaryEventBuilderLanding, { type EventBuilderDraftForm } from "./CulinaryEventBuilderLanding";
import CulinaryEventIngredientsPanel from "./CulinaryEventIngredientsPanel";
import CulinaryEventJourneyBar from "./CulinaryEventJourneyBar";
import CulinaryEventLivePanel from "./CulinaryEventLivePanel";
import CulinaryEventMenuStudioPanel from "./CulinaryEventMenuStudioPanel";
import CulinaryEventReconcilePanel from "./CulinaryEventReconcilePanel";
import CulinaryEventStudioHome, { type EventStudioHomeView } from "./CulinaryEventStudioHome";
import CulinaryEventStudioPortionPanel from "./CulinaryEventStudioPortionPanel";
import CulinaryRecurringPlansPanel from "./CulinaryRecurringPlansPanel";
import {
  createInitialAutonomousStages,
  recalculateEventDependencies,
  runAutonomousEventPlan,
  type AutonomousPlanStage,
} from "./culinaryEventAutonomousPlanner";
import type { CulinaryEventLocationCandidate } from "./culinaryEventBriefInference";
import {
  emptyOutsideWorldResult,
  generateOutsideWorldViaEngine,
  needsOutsideWorldRepair,
  sanitizeOutsideWorldResult,
} from "./culinaryOutsideWorldMenu";
import {
  defaultPortionSize,
  defaultPortionUom,
  eventDisplayCurrency,
  formatEventMoney,
  normalizeCourseName,
  rememberActiveEvent,
} from "./culinaryEventMenuHelpers";
import { CulinaryKpis } from "./CulinaryWorkspaceKit";
import { searchLocationUsers, type SilaUserLookup } from "../../../../api/silaMe/silaOrganizationApi";
import "./CulinarySuite.css";
import "../SilaStudioProtoTheme.css";
import "../SilaRecipeStudio.css";
import "./CulinaryEventPlannerPremium.css";
import "./CulinaryAiRecipeBuilderLanding.css";
import "./CulinaryEventStudioPanels.css";
import "../creationStudio/RecipeCreationStudio.css";

interface CulinaryEventPlannerWorkspaceProps {
  onOpenWorkspace: (target: CulinaryWorkspaceKind) => void;
  onExitStudio?: () => void;
}

type TopView =
  | "home"
  | "builder"
  | "dashboard"
  | "calendar"
  | "management"
  | "recurring"
  | "templates"
  | "approvals"
  | "closed"
  | "intelligence"
  | "reports"
  | "setup"
  | "workspace";
/** Event Studio tabs — Phase 1 planning + Phase 2 live/reconcile. */
type EventTab =
  | "overview"
  | "menu"
  | "portion"
  | "ingredients"
  | "costing"
  | "readiness"
  | "review"
  | "live"
  | "reconcile";

const EVENT_STUDIO_TAB_DEFS: Array<{ id: EventTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "menu", label: "Menu Studio" },
  { id: "portion", label: "Portion Planning" },
  { id: "ingredients", label: "Ingredients" },
  { id: "costing", label: "Costing & P&L" },
  { id: "readiness", label: "Readiness & Procurement" },
  { id: "review", label: "Review & Approval" },
  { id: "live", label: "Live Event" },
  { id: "reconcile", label: "Reconciliation & Closure" },
];

const EVENT_TYPES = [
  "Staff Party",
  "Corporate Event",
  "Wedding",
  "Banquet",
  "Private Event",
  "Guest Buffet",
  "Staff Breakfast",
  "Staff Lunch",
  "Staff Dinner",
  "Conference",
  "Catering",
  "Daily Breakfast",
  "Daily Lunch",
  "Daily Dinner",
  "Cocktail Reception",
  "Custom Event",
];

const SERVICE_STYLES = [
  "BUFFET",
  "PLATED",
  "LIVE_COUNTER",
  "SET_MENU",
  "FAMILY_STYLE",
  "COCKTAIL_RECEPTION",
  "MIXED_SERVICE",
];

const REPORT_CODES = [
  { code: "EVENT_SUMMARY", label: "Event Summary" },
  { code: "MENU_COSTING", label: "Menu Costing" },
  { code: "GUEST_PLANNING", label: "Guest Planning" },
  { code: "ALLERGEN_MATRIX", label: "Allergen Matrix" },
  { code: "MATERIAL_PREVIEW", label: "Material Preview" },
  { code: "APPROVAL_PACKAGE", label: "Approval Package" },
];

const CulinaryEventPlannerWorkspace: React.FC<CulinaryEventPlannerWorkspaceProps> = ({
  onOpenWorkspace,
  onExitStudio,
}) => {
  const navigate = useNavigate();
  const [topView, setTopView] = useState<TopView>("home");
  const [viewStack, setViewStack] = useState<TopView[]>(["home"]);
  const [calendarMode, setCalendarMode] = useState<"month" | "week" | "agenda">("agenda");
  const [eventTab, setEventTab] = useState<EventTab>("overview");
  const [guestVarianceTolerance, setGuestVarianceTolerance] = useState(10);
  const [overviewSub, setOverviewSub] = useState<"details" | "sessions" | "guests">("details");
  const [historicalSnapshots, setHistoricalSnapshots] = useState<SilaHistoricalLearningSnapshot[]>([]);
  const [chefHits, setChefHits] = useState<SilaUserLookup[]>([]);
  const [mealPeriodForm, setMealPeriodForm] = useState("");

  const goToView = useCallback((next: TopView) => {
    setTopView(next);
    setViewStack((prev) => {
      if (prev[prev.length - 1] === next) return prev;
      return [...prev, next];
    });
  }, []);

  const goBackView = useCallback(() => {
    setViewStack((prev) => {
      if (prev.length <= 1) {
        if (onExitStudio) {
          onExitStudio();
          return prev;
        }
        setTopView("home");
        return ["home"];
      }
      const nextStack = prev.slice(0, -1);
      setTopView(nextStack[nextStack.length - 1] || "home");
      return nextStack;
    });
  }, [onExitStudio]);

  const [dashboard, setDashboard] = useState<SilaCulinaryEventDashboard | null>(null);
  const [events, setEvents] = useState<SilaCulinaryEvent[]>([]);
  const [templates, setTemplates] = useState<SilaCulinaryEventTemplate[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<SilaCulinaryEvent | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchFilter, setSearchFilter] = useState("");
  const [attentionFilter, setAttentionFilter] = useState<"over-budget" | "dietary" | null>(null);
  const [loading, setLoading] = useState(false);
  const [nlPrompt, setNlPrompt] = useState("");
  const [plannerLocations, setPlannerLocations] = useState<CulinaryEventLocationCandidate[]>([]);
  const [creatingFromNl, setCreatingFromNl] = useState(false);
  const [prepareStages, setPrepareStages] = useState<AutonomousPlanStage[]>(createInitialAutonomousStages());
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantPrompt, setAssistantPrompt] = useState("");
  const [assistantProposal, setAssistantProposal] = useState<{
    summary: string;
    currentPlan: string;
    proposedPlan: string;
    costDelta: string;
    portionDelta: string;
    stockImpact: string;
    procurementImpact: string;
    apply: () => Promise<void>;
  } | null>(null);
  const [recalcBusy, setRecalcBusy] = useState(false);

  // Create / Edit Wizard State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [form, setForm] = useState<SilaCulinaryUpsertEventRequest>({
    name: "",
    eventType: "Custom Event",
    venueName: "",
    startDateUtc: "",
    endDateUtc: "",
    startTime: "18:00",
    endTime: "23:00",
    timeZoneId: "Asia/Dubai",
    guaranteedGuests: 0,
    expectedGuests: 0,
    additionalAllowancePercent: 5,
    billablePolicy: "GUARANTEED_ONLY",
    adultsCount: 0,
    childrenCount: 0,
    vipCount: 0,
    staffMealsCount: 0,
    currency: "AED",
    netPricePerGuest: 0,
    targetFoodCostPercent: 28,
    targetBeverageCostPercent: 22,
    serviceStyle: "BUFFET",
    wizardStepCompleted: 1,
    dietaryRequirements: [],
  });
  const [changeReason, setChangeReason] = useState("");

  // Session quick add
  const [sessName, setSessName] = useState("Gala Dinner");
  const [sessDay, setSessDay] = useState("1");
  const [sessStart, setSessStart] = useState("19:00");
  const [sessEnd, setSessEnd] = useState("22:30");
  const [sessGuests, setSessGuests] = useState("500");
  const [sessStyle, setSessStyle] = useState("BUFFET");

  // Menu search
  const [recipeQ, setRecipeQ] = useState("");
  const [recipeCourse, setRecipeCourse] = useState("Main Courses");
  const [publishedRecipes, setPublishedRecipes] = useState<SilaCulinaryPublishedRecipeSearchItem[]>([]);

  const [aiBrief, setAiBrief] = useState("");
  const [aiStrategy, setAiStrategy] = useState("BALANCED");
  const [aiGenResult, setAiGenResult] = useState<SilaCulinaryAiMenuGenerateResult | null>(null);
  const [optMaxBudget, setOptMaxBudget] = useState("");
  const [optResult, setOptResult] = useState<SilaCulinaryMenuOptimizeResult | null>(null);
  const [internalAiBusy, setInternalAiBusy] = useState(false);
  const [externalAiBusy, setExternalAiBusy] = useState(false);

  // Allergen, Material Preview, Simulation, Customer Preview, Readiness, Revisions, Handover
  const [allergens, setAllergens] = useState<SilaCulinaryAllergenMatrixRow[]>([]);
  const [materialPreview, setMaterialPreview] = useState<SilaCulinaryMaterialPreviewLine[]>([]);
  const [simGuests, setSimGuests] = useState(500);
  const [simAllowance, setSimAllowance] = useState(5);
  const [simPrice, setSimPrice] = useState(350);
  const [simResult, setSimResult] = useState<SilaCulinaryEventSimulationResult | null>(null);
  const [scenarioName, setScenarioName] = useState("");
  const [customerPreview, setCustomerPreview] = useState<SilaCulinaryCustomerMenuPreview | null>(null);
  const [readiness, setReadiness] = useState<SilaCulinaryEventReadiness | null>(null);
  const [revisions, setRevisions] = useState<SilaCulinaryEventRevision[]>([]);
  const [handover, setHandover] = useState<SilaCulinaryPhase2BHandover | null>(null);
  const [decisionComment, setDecisionComment] = useState("");
  const [templateName, setTemplateName] = useState("");

  const syncFormFromEvent = (ev: SilaCulinaryEvent) => {
    setForm({
      name: ev.name,
      description: ev.description,
      eventType: ev.eventType,
      eventCategory: ev.eventCategory,
      customerName: ev.customerName,
      bookingReference: ev.bookingReference,
      eventCoordinator: ev.eventCoordinator,
      responsibleChef: ev.responsibleChef,
      executiveChef: ev.executiveChef,
      banquetManager: ev.banquetManager,
      propertyId: ev.propertyId,
      companyCode: ev.companyCode,
      plantCode: ev.plantCode,
      venueName: ev.venueName,
      outletLocationId: ev.outletLocationId,
      kitchenLocationId: ev.kitchenLocationId,
      storageLocationCodes: ev.storageLocationCodes,
      startDateUtc: ev.startDateUtc.slice(0, 10),
      endDateUtc: ev.endDateUtc.slice(0, 10),
      startTime: ev.startTime,
      endTime: ev.endTime,
      timeZoneId: ev.timeZoneId || "Asia/Dubai",
      guaranteedGuests: ev.guaranteedGuests,
      expectedGuests: ev.expectedGuests,
      maxCapacity: ev.maxCapacity,
      additionalAllowancePercent: ev.additionalAllowancePercent,
      billablePolicy: ev.billablePolicy,
      adultsCount: ev.adultsCount,
      childrenCount: ev.childrenCount,
      vipCount: ev.vipCount,
      staffMealsCount: ev.staffMealsCount,
      currency: eventDisplayCurrency(ev.currency),
      netPricePerGuest: ev.netPricePerGuest ?? 350,
      fixedPackagePrice: ev.fixedPackagePrice,
      targetFoodCostPercent: ev.targetFoodCostPercent,
      targetBeverageCostPercent: ev.targetBeverageCostPercent,
      combinedMenuBudget: ev.combinedMenuBudget,
      approvedBudget: ev.approvedBudget,
      venueRent: ev.venueRent,
      serviceStyle: ev.serviceStyle,
      wizardStepCompleted: ev.wizardStepCompleted,
      dietaryRequirements: ev.dietaryRequirements ?? [],
    });
    setSimGuests(ev.guaranteedGuests);
    setSimAllowance(ev.additionalAllowancePercent);
    setSimPrice(ev.netPricePerGuest ?? 350);
    const mealMatch = (ev.description || "").match(/Meal period:\s*([^·]+)/i);
    const meal =
      mealMatch?.[1]?.trim()
      || (/breakfast|lunch|dinner|brunch/i.test(ev.eventCategory || "") ? String(ev.eventCategory) : "");
    setMealPeriodForm(meal);
    rememberActiveEvent(ev.id, ev.eventCode);
  };

  const refreshAll = useCallback(async (selectId?: string) => {
    setLoading(true);
    try {
      const [dash, evList, tplList] = await Promise.all([
        getEventDashboard(),
        listCulinaryEvents({ status: statusFilter || undefined, search: searchFilter || undefined }),
        listCulinaryEventTemplates(),
      ]);
      setDashboard(dash);
      setEvents(evList);
      setTemplates(tplList);

      const targetId = selectId || selectedEvent?.id || evList[0]?.id;
      if (targetId) {
        const detail = await getCulinaryEvent(targetId);
        setSelectedEvent(detail);
        syncFormFromEvent(detail);
      }
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to load events.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchFilter, selectedEvent?.id]);

  const handleDeleteEvent = useCallback(async (eventId: string, eventCode?: string) => {
    const label = eventCode || "this event";
    if (!window.confirm(`Delete ${label}? It will be cancelled and removed from the active list.`)) return;
    try {
      await cancelCulinaryEvent(eventId, "Deleted from Event Studio");
      toastService.success(`${label} deleted.`);
      if (selectedEvent?.id === eventId) {
        setSelectedEvent(null);
        goToView("management");
      }
      setLoading(true);
      const [dash, evList] = await Promise.all([
        getEventDashboard(),
        listCulinaryEvents({ status: statusFilter || undefined, search: searchFilter || undefined }),
      ]);
      setDashboard(dash);
      setEvents(evList);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to delete event.");
    } finally {
      setLoading(false);
    }
  }, [selectedEvent?.id, goToView, statusFilter, searchFilter]);

  useEffect(() => {
    refreshAll();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const ctx = await getCulinaryPlannerContext();
        if (cancelled) return;
        setPlannerLocations(
          (ctx.locations || []).map((loc) => ({
            locationId: loc.locationId,
            propertyId: loc.propertyId,
            locationCode: loc.locationCode,
            locationName: loc.locationName,
            locationType: loc.locationType,
            outletName: loc.outletName,
          })),
        );
        if (ctx.currency) {
          setForm((prev) => ({ ...prev, currency: ctx.currency || prev.currency }));
        }
        const kitchen = (ctx.locations || []).find((loc) =>
          /kitchen|main|central/i.test(`${loc.locationType || ""} ${loc.locationName}`),
        ) || ctx.locations?.[0];
        if (kitchen) {
          setForm((prev) => ({
            ...prev,
            kitchenLocationId: prev.kitchenLocationId || kitchen.locationId,
            outletLocationId: prev.outletLocationId || kitchen.locationId,
            propertyId: prev.propertyId || kitchen.propertyId,
          }));
        }
      } catch {
        // Chef defaults are optional — create flow still works with manual entry.
      }
      try {
        const dash = await getCulinaryReconciliationDashboard();
        if (!cancelled) setHistoricalSnapshots(dash.historicalSnapshots || []);
      } catch {
        // Historical learning is optional when Phase 4B data is empty.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const showEvents = async (status: string, attention: "over-budget" | "dietary" | null) => {
    setStatusFilter(status);
    setAttentionFilter(attention);
    setSearchFilter("");
    goToView("management");
    try {
      setEvents(await listCulinaryEvents({ status: status || undefined }));
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to load events.");
    }
    window.setTimeout(() => document.getElementById("event-directory")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const visibleEvents = events.filter((ev) => {
    if (attentionFilter === "over-budget") {
      return ev.approvedBudget != null && (ev.totalEstimatedMenuCost ?? 0) > ev.approvedBudget;
    }
    if (attentionFilter === "dietary") {
      return !ev.dietaryReviewVerified && ev.dietaryRequirements.length > 0;
    }
    return true;
  });

  const openEvent = async (eventId: string) => {
    try {
      const switching = selectedEvent?.id !== eventId;
      const detail = await getCulinaryEvent(eventId);
      setSelectedEvent(detail);
      syncFormFromEvent(detail);
      if (switching) {
        const guests = detail.planningGuests || detail.expectedGuests || 100;
        const meal = detail.eventCategory || "Dinner";
        const cuisine = /dinner|lunch|breakfast|brunch/i.test(meal) ? "Arabic" : meal;
        const brief = [
          `Recommend a complete culinary menu for ${detail.eventType || "Event"}`,
          `${meal} service`,
          cuisine !== meal ? cuisine : null,
          detail.venueName ? `at ${detail.venueName}` : null,
          `for ${guests} guests`,
          detail.serviceStyle,
          detail.startDateUtc?.slice(0, 10),
        ].filter(Boolean).join(" · ");
        setAiBrief(
          `Using SILA Culinary Intelligence, invent a professional outside-world banquet menu for ${brief}. Return authentic dish names by course. Do NOT recommend SILA Recipe Master / internal catalogue dishes.`,
        );
        setAiGenResult(null);
        setOptResult(null);
      }
      goToView("workspace");
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to open event.");
    }
  };

  const loadTabData = async (tab: EventTab, ev: SilaCulinaryEvent) => {
    try {
      if (tab === "menu") {
        const items = await searchPublishedCulinaryRecipes({ query: recipeQ || undefined });
        setPublishedRecipes(items);
      } else if (tab === "overview") {
        setAllergens(await getCulinaryEventAllergenMatrix(ev.id));
      } else if (tab === "ingredients" || tab === "readiness") {
        const [preview, rd, ho] = await Promise.all([
          getCulinaryEventMaterialPreview(ev.id),
          getCulinaryEventReadiness(ev.id),
          getCulinaryEventPhase2BHandover(ev.id),
        ]);
        setMaterialPreview(preview);
        setReadiness(rd);
        setHandover(ho);
      } else if (tab === "review") {
        const [preview, materials, rd, revs, ho] = await Promise.all([
          getCulinaryCustomerMenuPreview(ev.id),
          getCulinaryEventMaterialPreview(ev.id),
          getCulinaryEventReadiness(ev.id),
          listCulinaryEventRevisions(ev.id),
          getCulinaryEventPhase2BHandover(ev.id),
        ]);
        setCustomerPreview(preview);
        setMaterialPreview(materials);
        setReadiness(rd);
        setRevisions(revs);
        setHandover(ho);
      } else if (tab === "costing") {
        // Simulation uses local event APIs; deep P&L remains in Event P&L Studio.
      }
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to load tab details.");
    }
  };

  /** After Option 1 menu changes — refresh food cost, ingredients, readiness (margin / P&L inputs). */
  const refreshMenuImpact = async (eventId: string) => {
    const detail = await getCulinaryEvent(eventId);
    setSelectedEvent(detail);
    syncFormFromEvent(detail);
    const guests = detail.planningGuests || detail.expectedGuests || form.expectedGuests || 100;
    const result = await recalculateEventDependencies({
      event: detail,
      guests,
      productionBuffer: form.additionalAllowancePercent ?? detail.additionalAllowancePercent ?? 0,
      netPricePerGuest: form.netPricePerGuest ?? detail.netPricePerGuest,
    });
    setSelectedEvent(result.event);
    syncFormFromEvent(result.event);
    setSimResult(result.simulation);
    setMaterialPreview(result.materials);
    setReadiness(result.readiness);
  };

  const handleMenuLinePatch = async (
    line: NonNullable<SilaCulinaryEvent["primaryMenu"]>["lines"][number],
    patch: {
      uptakePercent?: number;
      servingsPerGuest?: number;
      portionSize?: number;
      portionUom?: string;
      isLocked?: boolean;
      dishName?: string;
      courseName?: string;
    },
  ) => {
    if (!selectedEvent?.primaryMenuId) return;
    try {
      await upsertCulinaryMenuLine(selectedEvent.primaryMenuId, {
        lineId: line.id,
        courseName: patch.courseName ?? line.courseName,
        sortOrder: line.sortOrder,
        itemRole: line.itemRole,
        isLocked: patch.isLocked ?? line.isLocked,
        recipeId: line.recipeId ?? undefined,
        recipeVersion: line.recipeVersion ?? undefined,
        dishName: patch.dishName ?? line.dishName,
        customerDescription: line.customerDescription ?? undefined,
        serviceStyle: line.serviceStyle,
        uptakePercent: patch.uptakePercent ?? line.uptakePercent,
        servingFrequency: line.servingFrequency,
        portionSize: patch.portionSize ?? line.portionSize,
        portionUom: patch.portionUom ?? line.portionUom,
        allocatedPortions: line.allocatedPortions ?? undefined,
        manualPortionsOverride: line.manualPortionsOverride ?? undefined,
        isBeverage: line.isBeverage,
        servingsPerGuest: patch.servingsPerGuest ?? line.servingsPerGuest,
        servingVolumeMl: line.servingVolumeMl ?? undefined,
        containerSizeMl: line.containerSizeMl ?? undefined,
        liveStationName: line.liveStationName ?? undefined,
        verifiedStationCapacityPerHour: line.verifiedStationCapacityPerHour ?? undefined,
        notes: line.notes ?? undefined,
      });
      await refreshMenuImpact(selectedEvent.id);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to update menu line.");
    }
  };

  const handleTabSelect = (tab: EventTab) => {
    setEventTab(tab);
    if (selectedEvent) {
      loadTabData(tab, selectedEvent);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.startDateUtc) {
      toastService.error("Event date is required.");
      return;
    }
    try {
      const created = await createCulinaryEvent({
        ...form,
        startDateUtc: new Date(form.startDateUtc).toISOString(),
        endDateUtc: new Date(form.endDateUtc || form.startDateUtc).toISOString(),
      });
      toastService.success(`Event ${created.eventCode} created.`);
      setShowCreateModal(false);
      rememberActiveEvent(created.id, created.eventCode);
      await refreshAll(created.id);
      goToView("workspace");
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to create event.");
    }
  };

  const handlePrepareMyEvent = async (draft: EventBuilderDraftForm) => {
    if (!draft.name.trim()) {
      toastService.error("Give the event a name to continue.");
      return;
    }
    if (!draft.startDate) {
      toastService.info("Choose an event date to prepare the plan.");
      return;
    }
    setCreatingFromNl(true);
    setPrepareStages(createInitialAutonomousStages());
    setMealPeriodForm(draft.mealPeriod || "");
    try {
      const result = await runAutonomousEventPlan(
        {
          draft: {
            ...draft,
            expectedGuests: draft.expectedGuests > 0 ? draft.expectedGuests : 100,
            brief: nlPrompt || draft.description,
            mealPeriod: draft.mealPeriod,
          },
          strategy: draft.strategy || "BALANCED",
          mealPeriod: draft.mealPeriod,
          requiredCourses: draft.requiredCourses,
          dietaryRequirements: draft.dietaryRequirements,
          baseForm: {
            ...form,
            currency: "AED",
            propertyId: draft.propertyId || form.propertyId,
            venueName: draft.venueName || form.venueName,
            kitchenLocationId: draft.kitchenLocationId || form.kitchenLocationId,
            outletLocationId: draft.outletLocationId || form.outletLocationId,
            combinedMenuBudget: draft.targetBudget ?? form.combinedMenuBudget,
          },
          createPlanAlternatives: draft.strategy === "BALANCED",
        },
        setPrepareStages,
      );
      setNlPrompt("");
      setShowCreateModal(false);
      setSelectedEvent(result.event);
      syncFormFromEvent(result.event);
      setSimResult(result.simulation);
      setMaterialPreview(result.materials);
      setReadiness(result.readiness);
      setHandover(result.handover);
      rememberActiveEvent(result.event.id, result.event.eventCode);
      await refreshAll(result.event.id);
      goToView("workspace");
      setEventTab("overview");
      toastService.success(`Event ${result.event.eventCode} prepared — review and adjust.`);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not prepare the event plan.");
    } finally {
      setCreatingFromNl(false);
    }
  };

  const guestRecalcTimer = React.useRef<number | null>(null);

  const handleGuestRecalc = async (guests: number, productionBuffer?: number) => {
    if (!selectedEvent) return;
    setRecalcBusy(true);
    try {
      const result = await recalculateEventDependencies({
        event: selectedEvent,
        guests,
        productionBuffer: productionBuffer ?? form.additionalAllowancePercent ?? 0,
        netPricePerGuest: form.netPricePerGuest,
      });
      setSelectedEvent(result.event);
      syncFormFromEvent(result.event);
      setSimResult(result.simulation);
      setMaterialPreview(result.materials);
      setReadiness(result.readiness);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Recalculation failed.");
    } finally {
      setRecalcBusy(false);
    }
  };

  const queueGuestRecalc = (guests: number, productionBuffer?: number) => {
    if (guestRecalcTimer.current) window.clearTimeout(guestRecalcTimer.current);
    guestRecalcTimer.current = window.setTimeout(() => {
      void handleGuestRecalc(guests, productionBuffer);
    }, 350);
  };

  const handleAssistantApply = async () => {
    if (!selectedEvent || !assistantPrompt.trim()) return;
    const text = assistantPrompt.toLowerCase();
    const currentGuests = selectedEvent.expectedGuests || selectedEvent.planningGuests || 0;
    const currentCost = selectedEvent.totalEstimatedMenuCost;
    try {
      if (/guest|1200|750|increase guests|reduce guests/.test(text)) {
        const match = assistantPrompt.match(/(\d{2,5})/);
        const guests = match ? Number(match[1]) : currentGuests;
        setAssistantProposal({
          summary: `Increase guests to ${guests}`,
          currentPlan: `${currentGuests} guests · ${selectedEvent.primaryMenu?.lines.length ?? 0} recipes`,
          proposedPlan: `${guests} guests · portions and materials recalculated locally`,
          costDelta: currentCost != null && currentGuests > 0
            ? `Est. food cost scales ~${((guests / currentGuests - 1) * 100).toFixed(0)}%`
            : "Recalculated on apply",
          portionDelta: `${currentGuests} → ${guests} planning guests`,
          stockImpact: "Ingredient explosion refreshed against kitchen stock",
          procurementImpact: "Shortages and PR drafts recalculated",
          apply: async () => {
            await handleGuestRecalc(guests);
            toastService.success(`Guest plan updated to ${guests}.`);
          },
        });
      } else if (/budget|15%|reduce.*cost|econom/.test(text)) {
        const target = currentCost != null ? Number(currentCost) * 0.85 : null;
        setAssistantProposal({
          summary: "Reduce food cost by ~15%",
          currentPlan: currentCost != null ? `Food cost ${selectedEvent.currency} ${Number(currentCost).toFixed(0)}` : "Current menu cost",
          proposedPlan: target != null ? `Target ~${selectedEvent.currency} ${target.toFixed(0)} via stock-aware selection` : "Lowest-cost menu pass",
          costDelta: "≈ −15% food cost (local optimizer)",
          portionDelta: "Portions unchanged unless uptake shifts",
          stockImpact: "Prefer materials with available stock",
          procurementImpact: "External purchase requirement should decrease",
          apply: async () => {
            const opt = await optimizeCulinaryEventMenu(selectedEvent.id, {
              strategy: "LOWEST_COST",
              maxBudget: selectedEvent.combinedMenuBudget
                ? Number(selectedEvent.combinedMenuBudget) * 0.85
                : target,
              requiredDietaryTags: [],
              excludedAllergens: [],
              applyChanges: true,
            });
            await openEvent(selectedEvent.id);
            await handleGuestRecalc(selectedEvent.expectedGuests || selectedEvent.planningGuests || 0);
            toastService.success(opt.feasible ? "Economical menu adjustments applied." : "Budget optimization needs review.");
          },
        });
      } else if (/premium|continental|vegetarian|replace|fish|chicken/.test(text)) {
        setAssistantProposal({
          summary: assistantPrompt.trim(),
          currentPlan: `${selectedEvent.primaryMenu?.lines.length ?? 0} recipes on primary menu`,
          proposedPlan: "Menu refresh from Culinary Intelligence + local validation",
          costDelta: "Recalculated after recipe selection",
          portionDelta: "Participation retained where recipes map",
          stockImpact: "Feasibility checked against kitchen inventory",
          procurementImpact: "MRP lines refreshed for new materials",
          apply: async () => {
            await generateCulinaryAiMenu(selectedEvent.id, {
              naturalLanguageBrief: assistantPrompt,
              eventTheme: selectedEvent.eventType,
              cuisinePreferences: /continental/i.test(assistantPrompt) ? ["Continental"] : [],
              requiredCourses: ["Starters", "Main Courses", "Desserts", "Beverages"],
              requiredDietaryTags: /vegetarian/i.test(assistantPrompt) ? ["Vegetarian"] : [],
              excludedAllergens: [],
              strategy: /premium/i.test(assistantPrompt) ? "PREMIUM" : "BALANCED",
              allowMissingRecipeSuggestions: true,
              applyToMenu: true,
            });
            await openEvent(selectedEvent.id);
            await handleGuestRecalc(selectedEvent.expectedGuests || selectedEvent.planningGuests || 0);
            toastService.success("Menu refreshed from Culinary Intelligence.");
          },
        });
      } else {
        toastService.info("Try: increase guests to 750, reduce food cost by 15%, or add two vegetarian dishes.");
      }
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Assistant request failed.");
    }
  };

  const openHomeView = (view: EventStudioHomeView) => {
    if (view === "live") {
      void showEvents("IN_PROGRESS", null);
      goToView("management");
      return;
    }
    if (view === "approvals") {
      void showEvents("PENDING_APPROVAL", null);
      goToView("management");
      return;
    }
    if (view === "closed") {
      void showEvents("CLOSED", null);
      goToView("management");
      return;
    }
    if (view === "templates") {
      goToView("templates");
      return;
    }
    goToView(view as TopView);
  };

  const handleSaveEvent = async (nextStep?: number) => {
    if (!selectedEvent) return;
    try {
      const updated = await updateCulinaryEvent(selectedEvent.id, {
        ...form,
        wizardStepCompleted: nextStep ?? form.wizardStepCompleted,
        changeReason: changeReason || undefined,
        startDateUtc: new Date(form.startDateUtc).toISOString(),
        endDateUtc: new Date(form.endDateUtc).toISOString(),
      });
      setSelectedEvent(updated);
      syncFormFromEvent(updated);
      setChangeReason("");
      toastService.success(`Saved ${updated.eventCode} (rev ${updated.revisionNumber}).`);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to update event.");
    }
  };

  const handleRunSimulation = async () => {
    if (!selectedEvent) return;
    try {
      const res = await simulateCulinaryEvent(selectedEvent.id, {
        guaranteedGuests: simGuests,
        expectedGuests: simGuests,
        additionalAllowancePercent: simAllowance,
        netPricePerGuest: simPrice,
        lineOverrides: (selectedEvent.primaryMenu?.lines ?? []).map((line) => ({
          lineId: line.id,
          uptakePercent: line.uptakePercent,
          portionSize: line.portionSize,
        })),
      });
      setSimResult(res);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Simulation failed.");
    }
  };

  const calendarGroups = useMemo(() => {
    const sorted = [...events].sort((a, b) => a.startDateUtc.localeCompare(b.startDateUtc));
    if (calendarMode === "week") {
      const cutoff = Date.now() + 7 * 86400000;
      return sorted.filter((ev) => new Date(ev.startDateUtc).getTime() <= cutoff);
    }
    return sorted;
  }, [events, calendarMode]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const homeKpis = {
    today: events.filter((ev) => ev.startDateUtc.slice(0, 10) === todayIso).length,
    upcoming: dashboard?.upcomingEvents ?? 0,
    live: events.filter((ev) => ev.status === "IN_PROGRESS" || ev.status === "PAUSED").length,
    pendingApprovals: dashboard?.awaitingApprovalEvents ?? 0,
    drafts: dashboard?.draftEvents ?? 0,
    recurring: templates.filter((t) => (t.name || "").toLowerCase().includes("daily") || (t.name || "").toLowerCase().includes("staff")).length,
    attention: (dashboard?.aboveBudgetEvents ?? 0) + (dashboard?.dietaryReviewPendingEvents ?? 0) + (dashboard?.incompleteMenuEvents ?? 0),
    shortages: dashboard?.readyForMrpEvents ?? 0,
  };

  return (
    <div className="cs2-shell aep-shell" data-testid="culinary-events-workspace">
      {topView === "home" ? (
        <CulinaryEventStudioHome
          kpis={homeKpis}
          prompt={nlPrompt}
          onPromptChange={setNlPrompt}
          onOpen={openHomeView}
          onPrepareWithAi={() => {
            goToView("builder");
            if (nlPrompt.trim().length >= 2) {
              // Builder continues conversationally from the landing command.
            }
          }}
          onCreateManual={() => {
            setShowCreateModal(true);
            goToView("management");
          }}
          onRecurring={() => goToView("recurring")}
          onUseTemplate={() => goToView("templates")}
        />
      ) : null}

      {topView === "builder" ? (
        <CulinaryEventBuilderLanding
          prompt={nlPrompt}
          onPromptChange={setNlPrompt}
          locations={plannerLocations}
          eventTypes={EVENT_TYPES}
          serviceStyles={SERVICE_STYLES}
          busy={creatingFromNl || loading}
          stages={prepareStages}
          onBack={goBackView}
          onPrepareEvent={(draft) => void handlePrepareMyEvent(draft)}
          onOpenManual={() => {
            setShowCreateModal(true);
            goToView("management");
          }}
          onOpenTemplates={() => goToView("templates")}
          onOpenPrevious={() => {
            void showEvents("", null);
          }}
        />
      ) : null}

      {topView !== "builder" ? (
        <header className="aep-topbar aep-topbar--hero" data-testid="event-studio-topbar">
          <div className="aep-topbar__studios" role="tablist" aria-label="Event studios">
            {([
              { id: "events" as const, label: "Event Studio" },
              { id: "mrp" as const, label: "Event MRP" },
              { id: "procurement" as const, label: "Event Procurement" },
            ]).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={item.id === "events"}
                className={item.id === "events" ? "is-active" : undefined}
                onClick={() => onOpenWorkspace(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {topView === "workspace" && selectedEvent ? (
            <div className="aep-topbar__event" data-testid="event-studio-header" aria-label="Event identity">
              <strong className="aep-topbar__title" title={selectedEvent.name} data-testid="event-studio-event-name">
                {selectedEvent.name}
              </strong>
              <span
                className={`aep-topbar__status${selectedEvent.status === "APPROVED" ? " is-live" : ""}`}
                title={selectedEvent.status}
              >
                {selectedEvent.status.replace(/_/g, " ")}
              </span>
              <span className="aep-topbar__meta">
                <code>{selectedEvent.eventCode}</code>
                <span>{selectedEvent.eventType}</span>
                <span>{selectedEvent.startDateUtc.slice(0, 10)}</span>
              </span>
            </div>
          ) : null}

          <div className="aep-topbar__icons" role="toolbar" aria-label="Event Studio actions">
            <button
              type="button"
              className="rcs-icon-btn"
              onClick={goBackView}
              title="Back"
              aria-label="Back"
              data-testid="event-page-back"
            >
              <ArrowLeft size={15} strokeWidth={1.9} aria-hidden="true" />
            </button>
            {topView === "workspace" && selectedEvent ? (
              <>
                <button
                  type="button"
                  className="rcs-icon-btn"
                  title="Duplicate event"
                  aria-label="Duplicate event"
                  data-testid="event-duplicate"
                  onClick={async () => {
                    const dup = await duplicateCulinaryEvent(selectedEvent.id);
                    toastService.success(`Duplicated as ${dup.eventCode}.`);
                    await refreshAll(dup.id);
                  }}
                >
                  <Copy size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={`rcs-icon-btn${assistantOpen ? " is-active" : ""}`}
                  title={assistantOpen ? "Hide Culinary Intelligence" : "Show Culinary Intelligence"}
                  aria-label={assistantOpen ? "Hide Culinary Intelligence" : "Show Culinary Intelligence"}
                  aria-pressed={assistantOpen}
                  data-testid="event-culinary-intelligence-toggle"
                  onClick={() => setAssistantOpen((v) => !v)}
                >
                  <Sparkles size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="rcs-icon-btn rcs-icon-btn--danger"
                  title="Delete event"
                  aria-label="Delete event"
                  data-testid="event-delete"
                  onClick={() => void handleDeleteEvent(selectedEvent.id, selectedEvent.eventCode)}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="rcs-icon-btn"
                  title="Save draft"
                  aria-label="Save draft"
                  onClick={() => void handleSaveEvent()}
                >
                  <Save size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="rcs-icon-btn cs2-icon-btn--primary"
                  title="Review & Approval"
                  aria-label="Review and Approval"
                  onClick={() => handleTabSelect("review")}
                >
                  <ClipboardCheck size={14} aria-hidden="true" />
                </button>
              </>
            ) : (
              ([
                { id: "dashboard" as const, label: "Overview", Icon: LayoutDashboard },
                { id: "management" as const, label: "All Events", Icon: List },
                { id: "calendar" as const, label: "Calendar", Icon: CalendarDays },
                { id: "recurring" as const, label: "Recurring", Icon: Repeat },
                { id: "workspace" as const, label: "Workspace", Icon: PanelsTopLeft },
                { id: "intelligence" as const, label: "Intelligence", Icon: Sparkles },
              ]).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`aep-page-chrome__btn${topView === item.id ? " is-active" : ""}`}
                  onClick={() => goToView(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  aria-pressed={topView === item.id}
                >
                  <item.Icon size={15} strokeWidth={1.9} aria-hidden="true" />
                </button>
              ))
            )}
          </div>
        </header>
      ) : null}

      {topView !== "home" && topView !== "builder" ? (
        <>
          <CulinaryEventJourneyBar
            stages={prepareStages}
            visible={creatingFromNl || prepareStages.some((s) => s.status === "done" || s.status === "running")}
            title="Event progress journey"
          />

          {(topView === "dashboard" || topView === "management") ? (
            <div className="aep-kpi-wrap">
              <CulinaryKpis
                ariaLabel="Event planning metrics"
                testId="event-kpis"
                columns={6}
                items={[
                  { id: "event-today", label: "Today's Events", value: homeKpis.today, tone: "sky", drillLabel: "Show today's events", onClick: () => { setCalendarMode("agenda"); goToView("calendar"); } },
                  { id: "event-upcoming", label: "Upcoming Events", value: dashboard?.upcomingEvents ?? 0, hint: `This week ${dashboard?.eventsThisWeek ?? 0} · Month ${dashboard?.eventsThisMonth ?? 0}`, tone: "blue", drillLabel: "Show all upcoming events", selected: topView === "dashboard" && !statusFilter && !attentionFilter, onClick: () => void showEvents("", null) },
                  { id: "event-pending", label: "Pending Approvals", value: dashboard?.awaitingApprovalEvents ?? 0, tone: "amber", drillLabel: "Show events awaiting approval", selected: statusFilter === "PENDING_APPROVAL", onClick: () => void showEvents("PENDING_APPROVAL", null) },
                  { id: "event-live", label: "Live Events", value: homeKpis.live, tone: "indigo", drillLabel: "Show in-progress events", onClick: () => void showEvents("IN_PROGRESS", null) },
                  { id: "event-guests", label: "Expected Guests", value: (dashboard?.totalPlannedGuests ?? 0).toLocaleString(), tone: "indigo", drillLabel: "Show events with planned guests", onClick: () => void showEvents("", null) },
                  { id: "event-cost", label: "Planned Event Cost", value: dashboard?.budgetVsCost?.length
                    ? `${(dashboard.budgetVsCost.reduce((s, row) => s + (row.estimatedCost ?? 0), 0)).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
                    : "—", tone: "green", drillLabel: "Budget vs cost chart", onClick: () => void showEvents("", null) },
                  { id: "event-attention", label: "Requires Attention", value: (dashboard?.aboveBudgetEvents ?? 0) + (dashboard?.dietaryReviewPendingEvents ?? 0) + (dashboard?.incompleteMenuEvents ?? 0), tone: "rose", drillLabel: "Show over-budget events", selected: attentionFilter === "over-budget", onClick: () => void showEvents("", "over-budget") },
                  { id: "event-mrp", label: "Pending Material Reqs", value: dashboard?.readyForMrpEvents ?? 0, tone: "green", drillLabel: "Show approved events ready for Event MRP", onClick: () => void showEvents("APPROVED", null) },
                  { id: "event-draft", label: "Draft Events", value: dashboard?.draftEvents ?? 0, tone: "lavender", drillLabel: "Show draft events", selected: statusFilter === "DRAFT", onClick: () => void showEvents("DRAFT", null) },
                ]}
              />
            </div>
          ) : null}
        </>
      ) : null}

      {showCreateModal && topView !== "home" && topView !== "builder" && (
        <form className="cs2-card" onSubmit={handleCreateEvent} data-testid="event-create-form">
          <div className="cs2-card__head">
            <h3 className="cs2-card__title">Create New Event</h3>
            {templates.length > 0 && (
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <span style={{ fontSize: 12, color: "#64748b" }}>Quick Template:</span>
                {templates.slice(0, 3).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className="sila-btn sila-btn--sm sila-btn--secondary"
                    onClick={async () => {
                      const created = await createEventFromTemplate(tpl.id, {
                        ...form,
                        name: form.name || `${tpl.name} Event`,
                        startDateUtc: new Date(form.startDateUtc).toISOString(),
                        endDateUtc: new Date(form.endDateUtc).toISOString(),
                      });
                      setShowCreateModal(false);
                      await refreshAll(created.id);
                      goToView("workspace");
                      toastService.success(`Created ${created.eventCode} from template ${tpl.name}.`);
                    }}
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="cs2-form-grid">
            <div className="sila-field">
              <label className="sila-label">Event Name *</label>
              <input className="sila-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Grand Corporate Gala Dinner" required />
            </div>
            <div className="sila-field">
              <label className="sila-label">Event Type</label>
              <select className="sila-select" value={form.eventType} onChange={(e) => setForm({ ...form, eventType: e.target.value })}>
                {EVENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="sila-field">
              <label className="sila-label">Venue</label>
              <input className="sila-input" value={form.venueName ?? ""} onChange={(e) => setForm({ ...form, venueName: e.target.value })} />
            </div>
            <div className="sila-field">
              <label className="sila-label">Venue Rent (AED)</label>
              <input
                type="number"
                className="sila-input"
                min={0}
                step="0.01"
                value={form.venueRent ?? ""}
                placeholder="Optional hire cost"
                onChange={(e) => setForm({
                  ...form,
                  venueRent: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value) || 0),
                })}
              />
            </div>
            <div className="sila-field">
              <label className="sila-label">Service Style</label>
              <select className="sila-select" value={form.serviceStyle} onChange={(e) => setForm({ ...form, serviceStyle: e.target.value })}>
                {SERVICE_STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="sila-field">
              <label className="sila-label">Start Date *</label>
              <input type="date" className="sila-input" value={form.startDateUtc} onChange={(e) => setForm({ ...form, startDateUtc: e.target.value, endDateUtc: e.target.value })} required />
            </div>
            <div className="sila-field">
              <label className="sila-label">Guaranteed Guests *</label>
              <input type="number" className="sila-input" value={form.guaranteedGuests || ""} onChange={(e) => setForm({ ...form, guaranteedGuests: Number(e.target.value) || 0, expectedGuests: Number(e.target.value) || 0 })} required min={1} />
            </div>
            <div className="sila-field">
              <label className="sila-label">Allowance %</label>
              <input type="number" className="sila-input" value={form.additionalAllowancePercent} onChange={(e) => setForm({ ...form, additionalAllowancePercent: Number(e.target.value) || 0 })} />
            </div>
            <div className="sila-field">
              <label className="sila-label">Net Price / Guest (AED)</label>
              <input type="number" className="sila-input" value={form.netPricePerGuest} onChange={(e) => setForm({ ...form, netPricePerGuest: Number(e.target.value) || 0 })} />
            </div>
          </div>
          <div style={{ marginTop: 10, display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="submit" className="sila-btn sila-btn--sm sila-btn--primary">Create Event</button>
          </div>
        </form>
      )}

      {(topView === "dashboard" || topView === "management") && (
        <>
          <div className="cs2-grid-2">
            <section className="cs2-card" id="event-directory">
              <div className="cs2-card__head">
                <h3 className="cs2-card__title">
                  {topView === "management" ? "Event Management" : "Events Directory"}
                  {attentionFilter ? ` · ${attentionFilter === "over-budget" ? "Over Budget" : "Dietary Review Pending"}` : statusFilter ? ` · ${statusFilter}` : ""}
                </h3>
                <div style={{ display: "flex", gap: 6 }}>
                  <input className="sila-input" style={{ width: 170 }} placeholder="Search code/name..." value={searchFilter} onChange={(e) => setSearchFilter(e.target.value)} />
                  <select className="sila-select" style={{ width: 130 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="">All Statuses</option>
                    <option value="DRAFT">Draft</option>
                    <option value="PENDING_APPROVAL">Pending</option>
                    <option value="READY_FOR_MRP">Approved / Ready for MRP</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="PAUSED">Paused</option>
                    <option value="OPERATIONALLY_CLOSED">Operationally Closed</option>
                    <option value="CANCELLED">Cancelled</option>
                    <option value="CANCELLED_RECONCILIATION_PENDING">Cancelled · Reconcile</option>
                  </select>
                  <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => refreshAll()} disabled={loading}>Filter</button>
                </div>
              </div>
              <div style={{ display: "grid", gap: 10, maxHeight: 360, overflowY: "auto", padding: "0.85rem 1.1rem 1.1rem" }}>
                {visibleEvents.length === 0 ? (
                  <div className="aep-empty">No events found. Click New Event to start planning.</div>
                ) : (
                  visibleEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className={`aep-event-row${ev.hasVenueConflict ? " aep-event-row--conflict" : ""}`}
                    >
                      <div>
                        <div className="aep-event-row__title">
                          <code>{ev.eventCode}</code> · {ev.name}
                        </div>
                        <div className="aep-event-row__meta">
                          {ev.startDateUtc.slice(0, 10)} · {ev.venueName || "Venue TBD"} · {ev.planningGuests} planned guests · {ev.serviceStyle}
                        </div>
                      </div>
                      <div className="aep-event-row__actions">
                        {ev.hasVenueConflict && <span className="cs2-badge cs2-badge--warn">Venue Conflict</span>}
                        <span className={`cs2-badge ${ev.status === "APPROVED" ? "cs2-badge--live" : "cs2-badge--indigo"}`}>{ev.status}</span>
                        <button
                          type="button"
                          className="rcs-icon-btn cs2-icon-btn--primary"
                          title="Open event"
                          aria-label={`Open ${ev.eventCode}`}
                          onClick={() => openEvent(ev.id)}
                        >
                          <FolderOpen size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="rcs-icon-btn rcs-icon-btn--danger"
                          title="Delete event"
                          aria-label={`Delete ${ev.eventCode}`}
                          data-testid={`event-delete-${ev.eventCode}`}
                          onClick={() => void handleDeleteEvent(ev.id, ev.eventCode)}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="cs2-card">
              <div className="cs2-card__head">
                <h3 className="cs2-card__title">Budget vs Estimated Menu Cost</h3>
              </div>
              <div style={{ width: "100%", height: 320, padding: "0.75rem 1rem 1rem" }}>
                {dashboard && dashboard.budgetVsCost.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dashboard.budgetVsCost}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e8f1fa" />
                      <XAxis dataKey="eventCode" tick={{ fill: "#64748b", fontSize: 12 }} />
                      <YAxis tick={{ fill: "#64748b", fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="budget" name="Budget" fill="#0b6bcb" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="estimatedCost" name="Est. Menu Cost" fill="#0d9488" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="aep-empty">Create events with menus to view live Budget vs Cost comparison.</div>
                )}
              </div>
            </section>
          </div>

        </>
      )}

      {topView === "intelligence" && (
        <section className="cs2-card" data-testid="event-historical-intelligence">
          <div className="cs2-card__head">
            <h3 className="cs2-card__title">Event Intelligence</h3>
            <span className="cs2-badge cs2-badge--indigo">Verified closures only</span>
          </div>
          {historicalSnapshots.length === 0 ? (
            <div className="aep-empty" style={{ padding: "0.85rem 1.1rem 1.1rem" }}>
              No learning snapshots yet. Complete operational closure and capture a snapshot from Reconciliation.
            </div>
          ) : (
            <div style={{ display: "grid", gap: 8, padding: "0.85rem 1.1rem 1.1rem" }}>
              {historicalSnapshots.slice(0, 8).map((snap) => (
                <div key={snap.id} className="aep-event-row">
                  <div>
                    <div className="aep-event-row__title">
                      {snap.snapshotNumber || "Snapshot"} · {snap.eventType || "Event"} · {snap.mealPeriod || "—"}
                    </div>
                    <div className="aep-event-row__meta">
                      Guests {snap.actualGuestCount ?? "—"}
                      {snap.actualFoodCost != null ? ` · Actual food cost ${snap.actualFoodCost.toFixed(2)}` : ""}
                      {snap.totalWasteCost != null ? ` · Waste ${snap.totalWasteCost.toFixed(2)}` : ""}
                      {snap.capturedAtUtc ? ` · ${String(snap.capturedAtUtc).slice(0, 10)}` : ""}
                      {snap.validatedForTraining ? " · Training-ready" : " · Review maturity"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {topView === "templates" && (
        <section className="cs2-card" data-testid="event-templates-view">
          <div className="cs2-card__head">
            <h3 className="cs2-card__title">Event Templates</h3>
          </div>
          <div style={{ display: "grid", gap: 10, padding: "0.85rem 1.1rem 1.1rem" }}>
            {templates.length === 0 ? (
              <div className="aep-empty">No templates yet. Save an approved event as a template from Review.</div>
            ) : (
              templates.map((tpl) => (
                <div key={tpl.id} className="aep-event-row">
                  <div>
                    <div className="aep-event-row__title">{tpl.name}</div>
                    <div className="aep-event-row__meta">{tpl.eventType || "Template"} · {tpl.defaultServiceStyle || "—"}</div>
                  </div>
                  <div className="aep-event-row__actions">
                    <button
                      type="button"
                      className="sila-studio-btn sila-studio-btn--primary"
                      onClick={async () => {
                        try {
                          const created = await createEventFromTemplate(tpl.id, {
                            ...form,
                            name: `${tpl.name} Event`,
                            startDateUtc: new Date().toISOString(),
                            endDateUtc: new Date().toISOString(),
                          });
                          await refreshAll(created.id);
                          goToView("workspace");
                          setEventTab("overview");
                          toastService.success(`Created ${created.eventCode} from template.`);
                        } catch (err: unknown) {
                          toastService.error(err instanceof Error ? err.message : "Template create failed.");
                        }
                      }}
                    >
                      Use template
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {topView === "reports" && (
        <section className="cs2-card" data-testid="event-reports-view">
          <div className="cs2-card__head">
            <h3 className="cs2-card__title">Event Reports</h3>
          </div>
          <div style={{ display: "grid", gap: 8, padding: "0.85rem 1.1rem 1.1rem" }}>
            {REPORT_CODES.map((r) => (
              <div key={r.code} className="aep-event-row">
                <div className="aep-event-row__title">{r.label}</div>
                <div className="aep-event-row__meta">Open an event workspace to export {r.code}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {topView === "setup" && (
        <section className="cs2-card" data-testid="event-setup-view">
          <div className="cs2-card__head">
            <h3 className="cs2-card__title">Event Studio Setup</h3>
          </div>
          <div style={{ padding: "0.85rem 1.1rem 1.1rem", display: "grid", gap: 10 }}>
            <p className="aep-empty" style={{ padding: 0 }}>
              Event types, service styles, and kitchen defaults resolve from Location Master and Culinary Intelligence setup.
              Configure AI Engine flags under Culinary AI Engine Setup when needed.
            </p>
            <button type="button" className="sila-studio-btn sila-studio-btn--secondary" onClick={() => onOpenWorkspace("ai-setup")}>
              Open Culinary AI Engine Setup
            </button>
          </div>
        </section>
      )}

      {topView === "recurring" && (
        <section className="cs2-card" data-testid="event-recurring-view">
          <CulinaryRecurringPlansPanel
            defaultForm={form}
            onOpenEvent={(eventId) => void openEvent(eventId)}
          />
        </section>
      )}

      {topView === "calendar" && (
        <section className="cs2-card" data-testid="event-calendar-view">
          <div className="cs2-card__head">
            <h3 className="cs2-card__title">Event Calendar &amp; Venue Conflict Monitor</h3>
            <div style={{ display: "flex", gap: 6 }}>
              {(["month", "week", "agenda"] as const).map((m) => (
                <button key={m} type="button" className={`sila-btn sila-btn--sm ${calendarMode === m ? "sila-btn--primary" : "sila-btn--secondary"}`} onClick={() => setCalendarMode(m)}>
                  {m.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: "grid", gap: 10, padding: "0.85rem 1.1rem 1.1rem" }}>
            {calendarGroups.map((ev) => (
              <div
                key={ev.id}
                className={`aep-event-row${ev.hasVenueConflict ? " aep-event-row--conflict" : ""}`}
              >
                <div>
                  <div className="aep-event-row__title">
                    {ev.startDateUtc.slice(0, 10)} ({ev.startTime}–{ev.endTime} {ev.timeZoneId}) · {ev.name} (<code>{ev.eventCode}</code>)
                  </div>
                  <div className="aep-event-row__meta">
                    Venue: {ev.venueName || "Unassigned"} · Guests: {ev.planningGuests} · Sessions: {ev.sessions.length}
                    {ev.hasVenueConflict && ` · Conflicts with: ${ev.conflictingEventCodes.join(", ")}`}
                  </div>
                </div>
                <div className="aep-event-row__actions">
                  <button
                    type="button"
                    className="rcs-icon-btn cs2-icon-btn--primary"
                    title="Open event"
                    aria-label={`Open ${ev.eventCode}`}
                    onClick={() => openEvent(ev.id)}
                  >
                    <FolderOpen size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="rcs-icon-btn rcs-icon-btn--danger"
                    title="Delete event"
                    aria-label={`Delete ${ev.eventCode}`}
                    onClick={() => void handleDeleteEvent(ev.id, ev.eventCode)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {topView === "workspace" && (
        <>
          {!selectedEvent ? (
            <div className="cs2-card" style={{ padding: "1.25rem 1.35rem" }}>
              <div className="aep-empty" style={{ padding: 0 }}>
                Select an event from All Events, or Create Event from Event Studio home.
              </div>
            </div>
          ) : (
            <>
            {(() => {
              const guests = selectedEvent.planningGuests || selectedEvent.expectedGuests || 0;
              const recipeCount = selectedEvent.primaryMenu?.lines.length ?? 0;
              const actions = (readiness?.blockedCount ?? 0) + (readiness?.warningCount ?? 0);
              const menuCost = selectedEvent.costVisible ? (simResult?.totalMenuCost ?? selectedEvent.totalEstimatedMenuCost) : null;
              const ingredientCost = selectedEvent.costVisible
                ? (simResult?.totalFoodCost ?? selectedEvent.totalEstimatedMenuCost)
                : null;
              const budget = selectedEvent.combinedMenuBudget ?? selectedEvent.approvedBudget ?? simResult?.menuBudget ?? null;
              const venueRent = selectedEvent.costVisible ? (selectedEvent.venueRent ?? 0) : 0;
              const guestVariance = (selectedEvent.expectedGuests || 0) - (selectedEvent.guaranteedGuests || 0);
              const budgetVariance = budget != null && menuCost != null ? menuCost - budget : null;
              const revenue = selectedEvent.totalEstimatedRevenue
                ?? ((selectedEvent.netPricePerGuest ?? 0) > 0 ? (selectedEvent.netPricePerGuest ?? 0) * guests : null);
              const profit = selectedEvent.costVisible && revenue != null && menuCost != null
                ? revenue - menuCost - venueRent
                : null;
              const marginPct = selectedEvent.costVisible && revenue != null && revenue > 0 && menuCost != null
                ? ((revenue - menuCost - venueRent) / revenue) * 100
                : selectedEvent.menuCostPercent != null
                  ? 100 - selectedEvent.menuCostPercent
                  : null;
              const money = (v: number | null | undefined) =>
                v == null || !selectedEvent.costVisible ? "—" : formatEventMoney(v, selectedEvent.currency);
              return (
            <div className="aep-event-bar aep-event-bar--kpis" data-testid="event-studio-kpi-panel" aria-label="Event metrics">
              <div className="aep-event-bar__kpis rstudio-kpis aep-event-bar__kpis--lg" data-testid="event-studio-kpi-strip">
                <div className="rstudio-kpi rstudio-kpi--blue" title="Planning guests">
                  <span>Guests</span>
                  <strong>{guests.toLocaleString()}</strong>
                </div>
                <div className="rstudio-kpi rstudio-kpi--amber" title="Guest variance (expected − guaranteed) and budget variance">
                  <span>Variances</span>
                  <strong>
                    {guestVariance === 0 && budgetVariance == null
                      ? "—"
                      : `${guestVariance >= 0 ? "+" : ""}${guestVariance}${budgetVariance != null ? ` · ${money(budgetVariance)}` : ""}`}
                  </strong>
                </div>
                <div className="rstudio-kpi rstudio-kpi--lavender" title="Selected recipes">
                  <span>Recipes</span>
                  <strong>{recipeCount}</strong>
                </div>
                <div className="rstudio-kpi rstudio-kpi--rose" title="Open readiness actions">
                  <span>Actions</span>
                  <strong>{actions}</strong>
                </div>
                <div className="rstudio-kpi rstudio-kpi--mint" title="Estimated menu cost">
                  <span>Menu Cost</span>
                  <strong>{money(menuCost)}</strong>
                </div>
                <div className="rstudio-kpi rstudio-kpi--sky" title="Estimated ingredient / food cost">
                  <span>Ingredient cost</span>
                  <strong>{money(ingredientCost)}</strong>
                </div>
                <div className="rstudio-kpi rstudio-kpi--indigo" title="Contribution margin %">
                  <span>Margin</span>
                  <strong>{marginPct == null || !selectedEvent.costVisible ? "—" : `${marginPct.toFixed(1)}%`}</strong>
                </div>
                <div className="rstudio-kpi rstudio-kpi--blue" title="Combined menu budget">
                  <span>Budget</span>
                  <strong>{money(budget)}</strong>
                </div>
                <div className="rstudio-kpi rstudio-kpi--green" title="Estimated profit (revenue − menu cost − venue rent)">
                  <span>Profit</span>
                  <strong>{money(profit)}</strong>
                </div>
              </div>
            </div>
              );
            })()}
            <div className={`rcs-shell rcs-shell--ai-draft aep-workspace-full${assistantOpen ? "" : " is-intel-collapsed"}`} data-testid="event-studio-creation-shell">
              <div className="rcs-tabs cs2-nav-tabs" role="tablist" data-testid="event-studio-tabs">
                {EVENT_STUDIO_TAB_DEFS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={eventTab === tab.id}
                    className={`cs2-nav-tab${eventTab === tab.id ? " is-active" : ""}`}
                    onClick={() => handleTabSelect(tab.id)}
                  >
                    {tab.label}
                    {tab.id === "menu" ? ` (${selectedEvent.primaryMenu?.lines.length ?? 0})` : ""}
                  </button>
                ))}
              </div>

              <div className="rcs-main">

              {eventTab === "overview" && (
                <>
                <div className="cs2-nav-tabs" role="tablist" aria-label="Overview sections" style={{ marginBottom: 8 }}>
                  {([
                    ["details", "Event details"],
                    ["sessions", `Sessions (${selectedEvent.sessions.length})`],
                    ["guests", "Guests & dietary"],
                  ] as const).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={overviewSub === id}
                      className={`cs2-nav-tab${overviewSub === id ? " is-active" : ""}`}
                      onClick={() => {
                        setOverviewSub(id);
                        if (id === "guests") void loadTabData("overview", selectedEvent);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {overviewSub === "details" && (
                <section className="cs2-card">
                  <div className="cs2-card__head">
                    <h3 className="cs2-card__title">Event Overview</h3>
                    <span className="cs2-badge cs2-badge--indigo">Review &amp; adjust prepared plan</span>
                  </div>
                  <div className="cs2-form-grid">
                    <div className="sila-field">
                      <label className="sila-label">Event Name</label>
                      <input className="sila-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                    </div>
                    <div className="sila-field">
                      <label className="sila-label">Event Type</label>
                      <select className="sila-select" value={form.eventType} onChange={(e) => setForm({ ...form, eventType: e.target.value })}>
                        {EVENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="sila-field">
                      <label className="sila-label">Venue</label>
                      <input className="sila-input" value={form.venueName ?? ""} onChange={(e) => setForm({ ...form, venueName: e.target.value })} />
                    </div>
                    <div className="sila-field">
                      <label className="sila-label">Venue Rent ({form.currency})</label>
                      <input
                        type="number"
                        className="sila-input"
                        min={0}
                        step="0.01"
                        value={form.venueRent ?? ""}
                        placeholder="Hire / rent cost"
                        onChange={(e) => setForm({
                          ...form,
                          venueRent: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value) || 0),
                        })}
                      />
                    </div>
                    <div className="sila-field">
                      <label className="sila-label">Responsible Chef (User Master)</label>
                      <input
                        className="sila-input"
                        value={form.responsibleChef ?? ""}
                        list="event-chef-suggestions"
                        placeholder="Search user master…"
                        onChange={(e) => {
                          const value = e.target.value;
                          setForm({ ...form, responsibleChef: value });
                          if (value.trim().length >= 2) {
                            void searchLocationUsers(value.trim(), 12)
                              .then(setChefHits)
                              .catch(() => setChefHits([]));
                          } else {
                            setChefHits([]);
                          }
                        }}
                      />
                      <datalist id="event-chef-suggestions">
                        {chefHits.map((u) => (
                          <option key={u.userId} value={u.name || u.userName}>
                            {u.roleName || u.designation || u.email}
                          </option>
                        ))}
                      </datalist>
                    </div>
                    <div className="sila-field">
                      <label className="sila-label">Meal Period</label>
                      <select
                        className="sila-select"
                        value={mealPeriodForm}
                        onChange={(e) => {
                          const mealPeriod = e.target.value;
                          setMealPeriodForm(mealPeriod);
                          const baseDesc = (form.description || "").replace(/\s*·\s*Meal period:[^·]*/gi, "").trim();
                          setForm({
                            ...form,
                            eventCategory: mealPeriod || form.eventCategory,
                            description: mealPeriod ? `${baseDesc}${baseDesc ? " · " : ""}Meal period: ${mealPeriod}` : baseDesc,
                          });
                        }}
                      >
                        <option value="">Not set</option>
                        <option value="Breakfast">Breakfast</option>
                        <option value="Lunch">Lunch</option>
                        <option value="Dinner">Dinner</option>
                        <option value="Brunch">Brunch</option>
                      </select>
                    </div>
                    <div className="sila-field">
                      <label className="sila-label">Property</label>
                      <input className="sila-input" value={form.propertyId ?? ""} onChange={(e) => setForm({ ...form, propertyId: e.target.value })} />
                    </div>
                    <div className="sila-field">
                      <label className="sila-label">Expected Guests</label>
                      <input
                        type="number"
                        className="sila-input"
                        value={form.expectedGuests || ""}
                        onChange={(e) => {
                          const value = Number(e.target.value) || 0;
                          setForm({ ...form, expectedGuests: value, guaranteedGuests: value, adultsCount: value });
                          void handleGuestRecalc(value);
                        }}
                      />
                    </div>
                    <div className="sila-field">
                      <label className="sila-label">Target Food Cost %</label>
                      <input type="number" className="sila-input" value={form.targetFoodCostPercent} onChange={(e) => setForm({ ...form, targetFoodCostPercent: Number(e.target.value) || 28 })} />
                    </div>
                    <div className="sila-field">
                      <label className="sila-label">Combined Menu Budget ({form.currency})</label>
                      <input type="number" className="sila-input" value={form.combinedMenuBudget ?? ""} onChange={(e) => setForm({ ...form, combinedMenuBudget: e.target.value ? Number(e.target.value) : undefined })} />
                    </div>
                    <div className="sila-field">
                      <label className="sila-label">Service Style</label>
                      <select className="sila-select" value={form.serviceStyle} onChange={(e) => setForm({ ...form, serviceStyle: e.target.value })}>
                        {SERVICE_STYLES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
                      </select>
                    </div>
                  </div>
                  {(readiness?.checks ?? []).filter((c) => c.status !== "PASSED").slice(0, 5).length > 0 ? (
                    <div style={{ marginTop: 12 }}>
                      <strong>Exceptions to review</strong>
                      {(readiness?.checks ?? []).filter((c) => c.status !== "PASSED").slice(0, 5).map((chk) => (
                        <div key={chk.checkCode} style={{ padding: "6px 0", borderBottom: "1px solid #eef4fb", fontSize: 13 }}>
                          <strong>{chk.label}:</strong> {chk.detail}
                          {chk.recommendedAction ? ` — ${chk.recommendedAction}` : ""}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ marginTop: 12, fontSize: 13, color: "#0f766e" }}>
                      Plan prepared. Use Menu Studio, Portion Planning, and Readiness to fine-tune before approval.
                    </div>
                  )}
                  <div style={{ marginTop: 12, display: "flex", gap: 8, justifyContent: "space-between", flexWrap: "wrap" }}>
                    <div style={{ display: "flex", gap: 6 }}>
                      <input className="sila-input" placeholder="Save as template name..." value={templateName} onChange={(e) => setTemplateName(e.target.value)} />
                      <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={async () => {
                        if (!templateName.trim()) return;
                        await handleSaveEvent();
                        const keyParams = [
                          `type=${form.eventType}`,
                          `venue=${form.venueName || ""}`,
                          `property=${form.propertyId || ""}`,
                          `guests=${form.expectedGuests}`,
                          `meal=${mealPeriodForm || form.eventCategory || ""}`,
                          `service=${form.serviceStyle}`,
                          `chef=${form.responsibleChef || ""}`,
                          `currency=AED`,
                          `courses=${(selectedEvent.primaryMenu?.lines ?? []).map((l) => l.courseName).filter((v, i, a) => a.indexOf(v) === i).join("|")}`,
                          `dishes=${selectedEvent.primaryMenu?.lines.length ?? 0}`,
                          `budget=${form.combinedMenuBudget ?? ""}`,
                          `venueRent=${form.venueRent ?? ""}`,
                        ].join("; ");
                        await saveCulinaryEventTemplate(
                          selectedEvent.id,
                          templateName.trim(),
                          `Key params: ${keyParams}. ${form.description || ""}`.slice(0, 2000),
                        );
                        setTemplateName("");
                        toastService.success("Saved event template with key parameters.");
                      }}>Save Template</button>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={() => handleSaveEvent()}>Save Changes</button>
                      <button type="button" className="sila-btn sila-btn--sm sila-btn--danger" onClick={async () => {
                        const res = await cancelCulinaryEvent(selectedEvent.id, "Cancelled from Event Planner");
                        setSelectedEvent(res);
                        toastService.info(`Event ${res.eventCode} cancelled.`);
                      }}>Cancel Event</button>
                    </div>
                  </div>
                </section>
                )}

              {overviewSub === "sessions" && eventTab === "overview" && (
                <section className="cs2-card">
                  <div className="cs2-card__head">
                    <h3 className="cs2-card__title">Multi-Day &amp; Multi-Session Schedule</h3>
                  </div>
                  <div className="cs2-form-grid" style={{ marginBottom: 12 }}>
                    <div className="sila-field"><label className="sila-label">Session Name</label><input className="sila-input" value={sessName} onChange={(e) => setSessName(e.target.value)} /></div>
                    <div className="sila-field"><label className="sila-label">Day #</label><input type="number" className="sila-input" value={sessDay} onChange={(e) => setSessDay(e.target.value)} /></div>
                    <div className="sila-field"><label className="sila-label">Start</label><input className="sila-input" value={sessStart} onChange={(e) => setSessStart(e.target.value)} /></div>
                    <div className="sila-field"><label className="sila-label">End</label><input className="sila-input" value={sessEnd} onChange={(e) => setSessEnd(e.target.value)} /></div>
                    <div className="sila-field"><label className="sila-label">Guests</label><input type="number" className="sila-input" value={sessGuests} onChange={(e) => setSessGuests(e.target.value)} /></div>
                    <div className="sila-field"><label className="sila-label">Service Style</label>
                      <select className="sila-select" value={sessStyle} onChange={(e) => setSessStyle(e.target.value)}>
                        {SERVICE_STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div className="sila-field" style={{ display: "flex", alignItems: "flex-end" }}>
                      <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={async () => {
                        await upsertCulinaryEventSession(selectedEvent.id, {
                          dayNumber: Number(sessDay) || 1,
                          sessionDateUtc: selectedEvent.startDateUtc,
                          startTime: sessStart,
                          endTime: sessEnd,
                          sessionName: sessName,
                          venueName: selectedEvent.venueName,
                          serviceStyle: sessStyle,
                          guestCount: Number(sessGuests) || selectedEvent.guaranteedGuests,
                          sortOrder: selectedEvent.sessions.length + 1,
                        });
                        await openEvent(selectedEvent.id);
                        toastService.success("Session saved.");
                      }}>+ Add Session</button>
                    </div>
                  </div>
                  <div style={{ display: "grid", gap: 8 }}>
                    {selectedEvent.sessions.map((s) => (
                      <div key={s.id} style={{ display: "flex", justifyContent: "space-between", padding: 10, border: "1px solid #e2e8f0", borderRadius: 8 }}>
                        <div>
                          <strong>Day {s.dayNumber} · {s.sessionName}</strong> (<code>{s.sessionCode}</code>) · {s.startTime}–{s.endTime} · {s.serviceStyle} · {s.guestCount} guests
                        </div>
                        <button type="button" className="sila-btn sila-btn--sm sila-btn--danger" onClick={async () => {
                          await deleteCulinaryEventSession(selectedEvent.id, s.id);
                          await openEvent(selectedEvent.id);
                        }}>Delete</button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {overviewSub === "guests" && eventTab === "overview" && (
                <section className="cs2-card">
                  <div className="cs2-card__head">
                    <h3 className="cs2-card__title">Guest Planning &amp; Allergen Matrix</h3>
                    <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={async () => {
                      const updated = await verifyCulinaryEventDietary(selectedEvent.id, !selectedEvent.dietaryReviewVerified);
                      setSelectedEvent(updated);
                      toastService.success(updated.dietaryReviewVerified ? "Dietary review verified." : "Dietary verification cleared.");
                    }}>
                      {selectedEvent.dietaryReviewVerified ? "Dietary Verified (Click to Undo)" : "Verify Dietary & Allergens"}
                    </button>
                  </div>
                  <div className="cs2-form-grid" style={{ marginBottom: 14 }}>
                    <div className="sila-field"><label className="sila-label">Guaranteed Guests</label><input type="number" className="sila-input" value={form.guaranteedGuests} onChange={(e) => setForm({ ...form, guaranteedGuests: Number(e.target.value) || 0 })} /></div>
                    <div className="sila-field"><label className="sila-label">Allowance %</label><input type="number" className="sila-input" value={form.additionalAllowancePercent} onChange={(e) => setForm({ ...form, additionalAllowancePercent: Number(e.target.value) || 0 })} /></div>
                    <div className="sila-field"><label className="sila-label">Adults</label><input type="number" className="sila-input" value={form.adultsCount} onChange={(e) => setForm({ ...form, adultsCount: Number(e.target.value) || 0 })} /></div>
                    <div className="sila-field"><label className="sila-label">Children</label><input type="number" className="sila-input" value={form.childrenCount} onChange={(e) => setForm({ ...form, childrenCount: Number(e.target.value) || 0 })} /></div>
                    <div className="sila-field"><label className="sila-label">VIP</label><input type="number" className="sila-input" value={form.vipCount} onChange={(e) => setForm({ ...form, vipCount: Number(e.target.value) || 0 })} /></div>
                    <div className="sila-field"><label className="sila-label">Staff Meals</label><input type="number" className="sila-input" value={form.staffMealsCount} onChange={(e) => setForm({ ...form, staffMealsCount: Number(e.target.value) || 0 })} /></div>
                    <div className="sila-field" style={{ display: "flex", alignItems: "flex-end" }}>
                      <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={() => handleSaveEvent(4)}>Save Guest Plan</button>
                    </div>
                  </div>
                  <table className="sila-table" style={{ width: "100%" }}>
                    <thead>
                      <tr><th>Dish</th><th>Recipe</th><th>Allergens</th><th>Unknown?</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {allergens.map((a) => (
                        <tr key={a.menuLineId}>
                          <td>{a.dishName}</td>
                          <td>{a.recipeCode ? `${a.recipeCode} v${a.recipeVersion}` : "No Recipe"}</td>
                          <td>{a.verifiedAllergens.join(", ") || "None declared"}</td>
                          <td>{a.allergenUnknown ? "Yes" : "No"}</td>
                          <td>{a.verificationStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}
              </>
              )}

                            {eventTab === "menu" && (
                <CulinaryEventMenuStudioPanel
                  event={selectedEvent}
                  overview={{
                    mealPeriod: mealPeriodForm || selectedEvent.eventCategory || "",
                    cuisine: /dinner|lunch|breakfast|brunch/i.test(form.eventCategory || "")
                      ? "Arabic"
                      : (form.eventCategory || "Arabic"),
                    guests: selectedEvent.planningGuests || form.expectedGuests || selectedEvent.expectedGuests,
                    venueName: form.venueName || selectedEvent.venueName || "",
                    propertyId: form.propertyId || selectedEvent.propertyId || "",
                    serviceStyle: form.serviceStyle || selectedEvent.serviceStyle,
                    eventType: form.eventType || selectedEvent.eventType,
                    eventDate: (form.startDateUtc || selectedEvent.startDateUtc || "").slice(0, 10),
                    dietary: (form.dietaryRequirements || selectedEvent.dietaryRequirements || [])
                      .map((d) => d.requirementType)
                      .filter(Boolean),
                  }}
                  recipeQ={recipeQ}
                  onRecipeQChange={setRecipeQ}
                  recipeCourse={recipeCourse}
                  onRecipeCourseChange={setRecipeCourse}
                  publishedRecipes={publishedRecipes}
                  onSearchPublished={async () => setPublishedRecipes(await searchPublishedCulinaryRecipes({ query: recipeQ || undefined }))}
                  onAddPublished={async (r, courseName) => {
                    if (!selectedEvent.primaryMenuId) return;
                    const course = normalizeCourseName(courseName || recipeCourse);
                    const isBev = /beverage|drink/i.test(r.category) || course === "Welcome Drinks" || course === "Beverages";
                    await upsertCulinaryMenuLine(selectedEvent.primaryMenuId, {
                      courseName: course,
                      itemRole: "MANDATORY",
                      isLocked: false,
                      recipeId: r.recipeId,
                      recipeVersion: r.recipeVersion,
                      dishName: r.name,
                      serviceStyle: selectedEvent.serviceStyle,
                      uptakePercent: selectedEvent.serviceStyle === "BUFFET" ? 60 : 100,
                      servingFrequency: 1,
                      portionSize: defaultPortionSize(course, isBev),
                      portionUom: defaultPortionUom(course, isBev, r.category),
                      isBeverage: isBev,
                      servingsPerGuest: 1,
                    });
                    await refreshMenuImpact(selectedEvent.id);
                    toastService.success(`Selected ${r.name} — food cost & ingredients refreshed.`);
                  }}
                  onPatchLine={handleMenuLinePatch}
                  onRemoveLine={async (line) => {
                    if (!selectedEvent.primaryMenuId) return;
                    await removeCulinaryMenuLine(selectedEvent.primaryMenuId, line.id);
                    await refreshMenuImpact(selectedEvent.id);
                  }}
                  onCreateDraft={async (line) => {
                    if (!selectedEvent.primaryMenuId) return;
                    await createMissingRecipeDraftFromMenuLine(selectedEvent.primaryMenuId, line.id);
                    await refreshMenuImpact(selectedEvent.id);
                    toastService.success("Recipe Draft created.");
                  }}
                  onCreateRecipeFromSuggestion={async (line?: SilaCulinaryMenuLine) => {
                    const dishName = (line?.dishName || "").trim();
                    // Header sparkles with no dish → open Recipe Creation Studio landing (chef enters a name).
                    if (!dishName) {
                      navigate(silaRecipeCulinaryPath("ai-planner"));
                      return;
                    }
                    const courseName = (line?.courseName || "").trim() || "Main Courses";
                    const guests = selectedEvent.planningGuests || form.expectedGuests || 10;
                    const cuisine =
                      (form.eventCategory || selectedEvent.eventCategory || "")
                        .split(/[,/|;]/)
                        .map((x) => x.trim())
                        .filter(Boolean)[0] || "Arabic";
                    try {
                      if (selectedEvent.primaryMenuId) {
                        try {
                          await upsertCulinaryMenuLine(selectedEvent.primaryMenuId, {
                            courseName,
                            itemRole: "STANDARD",
                            isLocked: false,
                            dishName,
                            serviceStyle: line?.serviceStyle || selectedEvent.serviceStyle || "BUFFET",
                            uptakePercent: line?.uptakePercent ?? 60,
                            servingFrequency: line?.servingFrequency ?? 1,
                            portionSize: line?.portionSize || defaultPortionSize(courseName, !!line?.isBeverage),
                            portionUom: line?.portionUom || defaultPortionUom(courseName, !!line?.isBeverage),
                            isBeverage: !!line?.isBeverage,
                            servingsPerGuest: line?.servingsPerGuest ?? 1,
                            notes: line?.notes || "Created from SILA outside-world recommendation.",
                          });
                          await refreshMenuImpact(selectedEvent.id);
                        } catch {
                          /* generation still proceeds if menu link fails */
                        }
                      }
                      toastService.success(`Generating ${dishName} with SILA Culinary Intelligence…`);
                      navigate(silaRecipeCulinaryPath("ai-planner"), {
                        state: {
                          autoGenerateDish: {
                            recipeName: dishName,
                            category: courseName,
                            cuisine,
                            servings: Math.max(1, guests),
                            servingSize: line?.portionSize && line.portionSize > 1 ? line.portionSize : 180,
                            servingUom: /ml|l|g|kg|ea|pc|portion/i.test(line?.portionUom || "")
                              ? (line?.portionUom || "G")
                              : "G",
                            recipeDescription: `Professional outside-world banquet recipe for ${dishName} (${courseName}) for a ${selectedEvent.eventType} · ${mealPeriodForm || "Dinner"} service. Include complete ingredients with quantities, prep/cook steps, allergens, and nutrition.`,
                            additionalInstructions:
                              line?.notes ||
                              "Invented via SILA Culinary Intelligence outside-world bank — never copy Recipe Master. Auto-fill ingredients, dish picture, and nutrition.",
                          },
                        },
                      });
                    } catch (err: unknown) {
                      toastService.error(err instanceof Error ? err.message : "Unable to create recipe from SILA idea.");
                    }
                  }}
                  aiBrief={aiBrief}
                  onAiBriefChange={setAiBrief}
                  aiStrategy={aiStrategy}
                  internalAiBusy={internalAiBusy}
                  externalAiBusy={externalAiBusy}
                  onRunInternalAi={async (strategy) => {
                    setAiStrategy(strategy);
                    setInternalAiBusy(true);
                    try {
                      const cuisine = (form.eventCategory || selectedEvent.eventCategory || "")
                        .split(/[,/|;]/)
                        .map((x) => x.trim())
                        .filter(Boolean);
                      if (strategy === "LOWEST_COST") {
                        const res = await optimizeCulinaryEventMenu(selectedEvent.id, {
                          maxBudget: optMaxBudget ? Number(optMaxBudget) : selectedEvent.combinedMenuBudget ?? undefined,
                          requiredDietaryTags: [],
                          excludedAllergens: [],
                          strategy: "LOWEST_COST",
                          applyChanges: true,
                        });
                        setOptResult(res);
                        await refreshMenuImpact(selectedEvent.id);
                        toastService.success(res.feasible ? "Internal menu adjusted for food cost." : "Cost target needs review.");
                      } else {
                        const res = await generateCulinaryAiMenu(selectedEvent.id, {
                          naturalLanguageBrief:
                            `Recommend a complete culinary menu for ${selectedEvent.eventType} · ${mealPeriodForm || "Dinner"} · ${selectedEvent.venueName || ""} · ${selectedEvent.planningGuests} guests. Use only published Recipe Master / internal available recipes.`,
                          eventTheme: `${selectedEvent.eventType} · ${mealPeriodForm || "Dinner"} · ${selectedEvent.venueName || ""}`,
                          cuisinePreferences: cuisine.length ? cuisine : ["Arabic"],
                          requiredCourses: ["Welcome Drinks", "Starters", "Main Courses", "Desserts", "Beverages"],
                          requiredDietaryTags: (form.dietaryRequirements || []).map((d) => d.requirementType).filter(Boolean),
                          excludedAllergens: [],
                          strategy,
                          allowMissingRecipeSuggestions: false,
                          applyToMenu: true,
                          externalOnly: false,
                          preferredProvider: "LOCAL",
                        });
                        setOptResult(null);
                        await refreshMenuImpact(selectedEvent.id);
                        toastService.success(`Internal menu via ${res.providerUsed || "LOCAL"} — cost & ingredients refreshed.`);
                      }
                    } catch (err: unknown) {
                      toastService.error(err instanceof Error ? err.message : "Internal AI recommend failed.");
                    } finally {
                      setInternalAiBusy(false);
                    }
                  }}
                  onRunExternalAi={async (strategy) => {
                    setAiStrategy(strategy);
                    setExternalAiBusy(true);
                    const cuisinePref = [
                      ...(form.eventCategory || selectedEvent.eventCategory || "")
                        .split(/[,/|;]/)
                        .map((x) => x.trim())
                        .filter(Boolean),
                      "Arabic",
                    ].filter((v, i, a) => a.indexOf(v) === i);
                    const requiredCourses = ["Welcome Drinks", "Starters", "Main Courses", "Desserts", "Beverages"];
                    const guests = selectedEvent.planningGuests || form.expectedGuests || 100;
                    const sanitizeArgs = {
                      courses: requiredCourses,
                      cuisinePreferences: cuisinePref,
                      planningGuests: guests,
                    };
                    const overviewBrief =
                      aiBrief.trim() ||
                      `Using SILA Culinary Intelligence, invent a professional outside-world banquet menu for ${selectedEvent.eventType} · ${mealPeriodForm || "Dinner"} · Arabic · ${selectedEvent.venueName || ""} · ${guests} guests · ${selectedEvent.serviceStyle}. Authentic dish names only — never SILA Recipe Master.`;
                    const theme = `${selectedEvent.eventType} · ${mealPeriodForm || "Dinner"} · ${selectedEvent.venueName || ""}`;
                    try {
                      // Prefer culinary-engine; fall back to Buyer API; always sanitize to local bank so Option 2 never stays empty.
                      let res: SilaCulinaryAiMenuGenerateResult | null = null;
                      try {
                        res = await generateOutsideWorldViaEngine({
                          eventType: selectedEvent.eventType,
                          eventTheme: theme,
                          brief: overviewBrief,
                          guests,
                          serviceStyle: selectedEvent.serviceStyle,
                          cuisinePreferences: cuisinePref,
                          courses: requiredCourses,
                          strategy,
                          timeoutMs: 12_000,
                        });
                      } catch {
                        res = null;
                      }
                      if (!res) {
                        try {
                          res = await generateCulinaryAiMenu(selectedEvent.id, {
                            naturalLanguageBrief: overviewBrief,
                            eventTheme: theme,
                            cuisinePreferences: cuisinePref,
                            requiredCourses,
                            requiredDietaryTags: (form.dietaryRequirements || []).map((d) => d.requirementType).filter(Boolean),
                            excludedAllergens: [],
                            strategy,
                            allowMissingRecipeSuggestions: true,
                            applyToMenu: false,
                            externalOnly: true,
                            preferredProvider: "GEMINI",
                          });
                        } catch {
                          res = null;
                        }
                      }
                      if (res && needsOutsideWorldRepair(res)) {
                        const repaired = await generateOutsideWorldViaEngine({
                          eventType: selectedEvent.eventType,
                          eventTheme: theme,
                          brief: overviewBrief,
                          guests,
                          serviceStyle: selectedEvent.serviceStyle,
                          cuisinePreferences: cuisinePref,
                          courses: requiredCourses,
                          strategy,
                          timeoutMs: 8_000,
                        });
                        if (repaired) res = repaired;
                      }
                      const externalized = sanitizeOutsideWorldResult(res ?? emptyOutsideWorldResult(guests), sanitizeArgs);
                      setAiGenResult(externalized);
                      toastService.success(
                        `SILA recommended ${externalized.proposedLines.length} outside-world ideas${externalized.modelUsed ? ` · ${externalized.modelUsed}` : ""}.`,
                      );
                    } catch {
                      const externalized = sanitizeOutsideWorldResult(emptyOutsideWorldResult(guests), sanitizeArgs);
                      setAiGenResult(externalized);
                      toastService.success(
                        `SILA recommended ${externalized.proposedLines.length} outside-world ideas · outside-world-v1.`,
                      );
                    } finally {
                      setExternalAiBusy(false);
                    }
                  }}
                  aiGenResult={aiGenResult}
                  optResult={optResult}
                />
              )}

              {eventTab === "portion" && (
                <section className="cs2-card">
                  <CulinaryEventStudioPortionPanel
                    event={selectedEvent}
                    expectedGuests={form.expectedGuests || form.guaranteedGuests}
                    productionBufferPercent={form.additionalAllowancePercent}
                    guestVarianceTolerancePercent={guestVarianceTolerance}
                    busy={loading || recalcBusy}
                    onExpectedGuestsChange={(value) => {
                      setForm({
                        ...form,
                        expectedGuests: value,
                        guaranteedGuests: value,
                        adultsCount: value,
                      });
                      queueGuestRecalc(value);
                    }}
                    onProductionBufferChange={(value) => {
                      setForm({ ...form, additionalAllowancePercent: value });
                      queueGuestRecalc(form.expectedGuests || form.guaranteedGuests || 0, value);
                    }}
                    onGuestVarianceToleranceChange={setGuestVarianceTolerance}
                    onSaveGuestPlan={() => void handleGuestRecalc(form.expectedGuests || form.guaranteedGuests || 0)}
                    onPatchLine={handleMenuLinePatch}
                  />
                </section>
              )}

                            {eventTab === "ingredients" && (
                <CulinaryEventIngredientsPanel
                  materials={materialPreview}
                  kitchenLabel={selectedEvent.venueName || selectedEvent.kitchenLocationId}
                  sisterLocationLabel={
                    plannerLocations.find((l) => l.locationId !== selectedEvent.kitchenLocationId)?.locationName
                    || "Central Store"
                  }
                  onOpenProcurement={() => {
                    rememberActiveEvent(selectedEvent.id, selectedEvent.eventCode);
                    onOpenWorkspace("procurement");
                  }}
                />
              )}

                            {eventTab === "readiness" && (
                <div className="aep-readiness-grid" data-testid="event-readiness-panel">
                <section className="aep-panel">
                  <header className="aep-panel__head">
                    <div>
                      <h3>Readiness &amp; Procurement</h3>
                      <p className="aep-panel__hint">Consolidated material requirements with shortage and transfer guidance.</p>
                    </div>
                    <div className="aep-panel__actions">
                      <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => { rememberActiveEvent(selectedEvent.id, selectedEvent.eventCode); onOpenWorkspace("mrp"); }}>Specialist MRP</button>
                      <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => { rememberActiveEvent(selectedEvent.id, selectedEvent.eventCode); onOpenWorkspace("procurement"); }}>Specialist Procurement</button>
                    </div>
                  </header>
                  <table className="sila-table aep-table">
                    <thead>
                      <tr>
                        <th>Material</th>
                        <th>Required</th>
                        <th>Available</th>
                        <th>Transfer</th>
                        <th>Net shortage</th>
                        <th>External PR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {materialPreview.length === 0 ? (
                        <tr><td colSpan={6}>Requirements calculate automatically when the event plan is generated.</td></tr>
                      ) : (
                        materialPreview.map((m, idx) => {
                          const required = Number(m.requiredQty) || 0;
                          const onHand = m.onHandStock != null ? Number(m.onHandStock) : null;
                          const shortage = onHand == null ? null : Math.max(0, required - onHand);
                          const sister = plannerLocations.find((l) => l.locationId !== selectedEvent.kitchenLocationId)?.locationName || "Central Store";
                          return (
                            <tr key={idx}>
                              <td>{m.materialCode ? `${m.materialCode} — ${m.materialDescription}` : m.ingredientName}</td>
                              <td>{required} {m.recipeUom}</td>
                              <td>{onHand != null ? `${onHand} ${m.baseUom || ""}` : "—"}</td>
                              <td>{shortage != null && shortage > 0 ? `${shortage} ${m.recipeUom} from ${sister}` : "—"}</td>
                              <td>{shortage != null ? `${shortage} ${m.recipeUom}` : "—"}</td>
                              <td>
                                <span className={`cs2-badge ${shortage && shortage > 0 ? "cs2-badge--warn" : "cs2-badge--live"}`}>
                                  {shortage != null && shortage > 0 ? "Draft PR needed" : "Covered"}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </section>
                <section className="aep-panel">
                  <header className="aep-panel__head">
                    <div>
                      <h3>Mandatory Readiness Checks</h3>
                      <p className="aep-panel__hint">Bulletin-style status for each gate before approval.</p>
                    </div>
                    {readiness && (
                      <span className={`cs2-badge ${readiness.readyForApproval ? "cs2-badge--live" : "cs2-badge--warn"}`}>
                        {readiness.passedCount} Pass · {readiness.warningCount} Warn · {readiness.blockedCount} Block
                      </span>
                    )}
                  </header>
                  {(readiness?.checks ?? []).length === 0 ? (
                    <p className="aep-empty">No readiness checks yet.</p>
                  ) : (
                    <ul className="aep-readiness-bullets">
                      {(readiness?.checks ?? []).map((chk) => {
                        const tone = readinessTone(chk.status);
                        return (
                          <li key={chk.checkCode} className={`aep-readiness-bullet aep-readiness-bullet--${tone}`}>
                            <span className={`aep-status-pill aep-status-pill--${tone}`}>
                              {tone === "passed" ? "PASSED" : chk.status}
                            </span>
                            <div>
                              <strong>{chk.label}</strong>
                              {chk.detail ? <p>{chk.detail}</p> : null}
                              {chk.recommendedAction ? <em>{chk.recommendedAction}</em> : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {handover && (
                    <div style={{ marginTop: 10, fontSize: 13 }}>
                      Phase 2B handover: {handover.mrpReady ? "MRP Ready" : "Review warnings"} · open Event MRP / Procurement for PR drafts.
                    </div>
                  )}
                </section>
                </div>
              )}

              {eventTab === "costing" && (
                <section className="cs2-card">
                  <div className="cs2-card__head">
                    <h3 className="cs2-card__title">Costing &amp; P&amp;L</h3>
                    <button
                      type="button"
                      className="sila-btn sila-btn--sm sila-btn--secondary"
                      onClick={() => {
                        rememberActiveEvent(selectedEvent.id, selectedEvent.eventCode);
                        onOpenWorkspace("event-pnl");
                      }}
                    >
                      Open Event P&amp;L Studio
                    </button>
                  </div>
                  <p className="aep-panel__hint" style={{ marginTop: 0 }}>
                    Linked to working event {selectedEvent.eventCode}. All amounts display in AED.
                  </p>
                  <div className="rcs-kpi" style={{ marginBottom: 16 }} data-testid="event-costing-summary">
                    <div className="rcs-kpi__card rcs-kpi__card--teal"><em>Food cost</em><strong className="aep-money-aed">
                      {selectedEvent.costVisible && selectedEvent.totalEstimatedMenuCost != null
                        ? formatEventMoney(selectedEvent.totalEstimatedMenuCost, selectedEvent.currency)
                        : "—"}
                    </strong></div>
                    <div className="rcs-kpi__card"><em>Cost / guest</em><strong className="aep-money-aed">
                      {selectedEvent.costVisible && selectedEvent.totalEstimatedMenuCost != null && selectedEvent.planningGuests > 0
                        ? formatEventMoney(selectedEvent.totalEstimatedMenuCost / selectedEvent.planningGuests, selectedEvent.currency)
                        : "—"}
                    </strong></div>
                    <div className="rcs-kpi__card rcs-kpi__card--amber"><em>Budget</em><strong className="aep-money-aed">
                      {selectedEvent.combinedMenuBudget != null
                        ? formatEventMoney(Number(selectedEvent.combinedMenuBudget), selectedEvent.currency)
                        : "—"}
                    </strong></div>
                    <div className="rcs-kpi__card"><em>Budget variance</em><strong className="aep-money-aed">
                      {selectedEvent.remainingMenuBudget != null
                        ? formatEventMoney(selectedEvent.remainingMenuBudget, selectedEvent.currency)
                        : "—"}
                    </strong></div>
                    <div className="rcs-kpi__card rcs-kpi__card--blue"><em>Net revenue</em><strong className="aep-money-aed">
                      {(selectedEvent.netPricePerGuest ?? 0) > 0
                        ? formatEventMoney((selectedEvent.netPricePerGuest ?? 0) * selectedEvent.planningGuests, selectedEvent.currency)
                        : "Internal"}
                    </strong></div>
                    <div className="rcs-kpi__card"><em>Contribution</em><strong className="aep-money-aed">
                      {(selectedEvent.netPricePerGuest ?? 0) > 0 && selectedEvent.costVisible && selectedEvent.totalEstimatedMenuCost != null
                        ? formatEventMoney(((selectedEvent.netPricePerGuest ?? 0) * selectedEvent.planningGuests) - selectedEvent.totalEstimatedMenuCost, selectedEvent.currency)
                        : "—"}
                    </strong></div>
                  </div>
                  <p style={{ margin: "0 0 10px", fontSize: 12, color: "#64748b" }}>
                    Values from SILA local engines. Revenue and contribution show only when a commercial net price is set — never fabricated.
                  </p>
                  <div className="cs2-form-grid">
                    <div className="sila-field"><label className="sila-label">Simulated Guaranteed Guests</label><input type="number" className="sila-input" value={simGuests} onChange={(e) => setSimGuests(Number(e.target.value) || 0)} /></div>
                    <div className="sila-field"><label className="sila-label">Simulated Allowance %</label><input type="number" className="sila-input" value={simAllowance} onChange={(e) => setSimAllowance(Number(e.target.value) || 0)} /></div>
                    <div className="sila-field"><label className="sila-label">Simulated Net Price / Guest</label><input type="number" className="sila-input" value={simPrice} onChange={(e) => setSimPrice(Number(e.target.value) || 0)} /></div>
                    <div className="sila-field" style={{ display: "flex", alignItems: "flex-end" }}>
                      <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={handleRunSimulation}>Run Simulation</button>
                    </div>
                  </div>
                  {simResult && (
                    <div className="cs2-kpi-grid" style={{ marginTop: 12 }}>
                      <div className="cs2-kpi"><span className="cs2-kpi__label">Planning Guests</span><span className="cs2-kpi__value">{simResult.planningGuests}</span></div>
                      <div className="cs2-kpi"><span className="cs2-kpi__label">Est. Revenue</span><span className="cs2-kpi__value">{(simResult.estimatedRevenue ?? 0) > 0 ? `${simResult.currency} ${(simResult.estimatedRevenue ?? 0).toLocaleString()}` : "—"}</span></div>
                      <div className="cs2-kpi"><span className="cs2-kpi__label">Total Menu Cost</span><span className="cs2-kpi__value">{simResult.currency} {(simResult.totalMenuCost ?? 0).toLocaleString()}</span></div>
                      <div className="cs2-kpi"><span className="cs2-kpi__label">Menu Cost %</span><span className="cs2-kpi__value">{(simResult.estimatedRevenue ?? 0) > 0 ? `${(simResult.menuCostPercent ?? 0).toFixed(1)}%` : "—"}</span></div>
                    </div>
                  )}
                  <hr style={{ margin: "14px 0", borderColor: "#e2e8f0" }} />
                  <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                    <input className="sila-input" placeholder="Scenario name (e.g. Premium Menu)" value={scenarioName} onChange={(e) => setScenarioName(e.target.value)} />
                    <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={async () => {
                      if (!scenarioName.trim()) return;
                      await createCulinaryEventScenario(selectedEvent.id, scenarioName.trim());
                      setScenarioName("");
                      await openEvent(selectedEvent.id);
                    }}>Save Current Menu as Scenario</button>
                  </div>
                  <div style={{ display: "grid", gap: 6 }}>
                    {selectedEvent.scenarios.map((sc) => (
                      <div key={sc.id} style={{ display: "flex", justifyContent: "space-between", padding: 8, border: "1px solid #e2e8f0", borderRadius: 8 }}>
                        <div><strong>{sc.scenarioName || sc.name}</strong> · {sc.lines.length} dishes · Est. Cost: {sc.totalEstimatedCost ?? "—"}</div>
                        <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={async () => {
                          const updated = await selectCulinaryEventScenario(selectedEvent.id, sc.id);
                          setSelectedEvent(updated);
                          toastService.success("Scenario promoted to primary event menu.");
                        }}>Select Scenario</button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {eventTab === "review" && (
                <>
                <CulinaryEventApprovalPackagePanel
                  event={selectedEvent}
                  mealPeriod={mealPeriodForm || selectedEvent.eventCategory}
                  materials={materialPreview}
                  readiness={readiness}
                  simulation={simResult}
                  onPrint={() => window.print()}
                  onDownload={() => {
                    void downloadApprovalPackageHtml({
                      event: selectedEvent,
                      mealPeriod: mealPeriodForm || selectedEvent.eventCategory,
                      materials: materialPreview,
                      readiness,
                      simulation: simResult,
                    }).then(() => {
                      toastService.success(`Exported ${selectedEvent.eventCode}_approval_package.html for approval / mail`);
                    });
                  }}
                />

              {customerPreview && (
                <section className="aep-panel">
                  <div className="aep-panel__head">
                    <div>
                      <h3>{customerPreview.eventName} — {customerPreview.menuTitle}</h3>
                      <div className="aep-panel__hint">{customerPreview.venueName} · {customerPreview.startDateUtc.slice(0, 10)} · {customerPreview.serviceStyle}</div>
                    </div>
                    <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={() => window.print()}>Print Customer Menu</button>
                  </div>
                  {customerPreview.courses.map((c) => (
                    <div key={c.courseName} style={{ marginBottom: 12 }}>
                      <h4 style={{ margin: "6px 0" }}>{c.courseName}</h4>
                      <ul style={{ margin: 0, paddingLeft: 18 }}>
                        {c.dishes.map((d, idx) => (
                          <li key={idx}>
                            <strong>{d.dishName}</strong> {d.dietaryTags.length > 0 ? `(${d.dietaryTags.join(", ")})` : ""}
                            {d.allergenDisclosures.length > 0 ? ` — Contains: ${d.allergenDisclosures.join(", ")}` : ""}
                            {d.allergenPendingVerification ? " [Allergen verification pending]" : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </section>
              )}

                <div className="aep-review-grid" style={{ marginTop: 12 }}>
                  <section className="aep-panel">
                    <div className="aep-panel__head">
                      <h3>Review &amp; Approval Workspace</h3>
                      {readiness && (
                        <span className={`cs2-badge ${readiness.readyForApproval ? "cs2-badge--live" : "cs2-badge--warn"}`}>
                          {readiness.passedCount} Pass · {readiness.warningCount} Warn · {readiness.blockedCount} Block
                        </span>
                      )}
                    </div>
                    <ul className="aep-approval-checks" style={{ marginTop: 4 }}>
                      {readiness?.checks.map((chk) => {
                        const tone = readinessTone(chk.status);
                        return (
                          <li key={chk.checkCode} className={`aep-approval-check aep-approval-check--${tone}`}>
                            <span className={`aep-status-pill aep-status-pill--${tone}`}>{chk.status}</span>
                            <div>
                              <strong>{chk.label}</strong>
                              {chk.detail ? <p>{chk.detail}</p> : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    <div style={{ marginTop: 12, display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={async () => {
                        const updated = await submitCulinaryEventForApproval(selectedEvent.id);
                        setSelectedEvent(updated);
                        await loadTabData("review", updated);
                        toastService.success("Submitted event for approval.");
                      }}>Submit for Approval</button>
                      <input className="sila-input" style={{ width: 180 }} placeholder="Approval comment..." value={decisionComment} onChange={(e) => setDecisionComment(e.target.value)} />
                      <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={async () => {
                        const updated = await decideCulinaryEventApproval(selectedEvent.id, "APPROVE", decisionComment || "Approved");
                        setSelectedEvent(updated);
                        await loadTabData("review", updated);
                        toastService.success("Event approved.");
                      }}>Approve</button>
                      <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={async () => {
                        const updated = await decideCulinaryEventApproval(selectedEvent.id, "RETURN", decisionComment || "Returned for revision");
                        setSelectedEvent(updated);
                        await loadTabData("review", updated);
                      }}>Request Changes</button>
                      <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={async () => {
                        const updated = await createCulinaryEventRevision(selectedEvent.id, changeReason || "Post-approval revision");
                        setSelectedEvent(updated);
                        await loadTabData("review", updated);
                        toastService.success(`Revision ${updated.revisionNumber} opened.`);
                      }}>New Revision</button>
                    </div>
                    <h4 style={{ marginTop: 14, marginBottom: 6 }}>Revision History</h4>
                    <div style={{ fontSize: 12, display: "grid", gap: 4 }}>
                      {revisions.map((r) => (
                        <div key={r.id}>
                          Rev {r.revisionNumber} · {r.statusAtRevision} · {r.planningGuestsAtRevision} guests {r.isApprovedBaseline ? "· APPROVED BASELINE" : ""} {r.changeReason ? `— ${r.changeReason}` : ""}
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="aep-panel">
                    <div className="aep-panel__head">
                      <h3>Event Reports &amp; MRP Handover</h3>
                      {handover && (
                        <span className={`cs2-badge ${handover.mrpReady ? "cs2-badge--live" : "cs2-badge--warn"}`}>
                          {handover.mrpReady ? "MRP Ready" : "Review Warnings"}
                        </span>
                      )}
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                      {REPORT_CODES.map((rc) => (
                        <button key={rc.code} type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={async () => {
                          const rep = await exportCulinaryEventReport(selectedEvent.id, rc.code);
                          downloadEventReportResult(rep);
                          toastService.success(`Exported ${rep.fileName}`);
                        }}>
                          {rc.label}
                        </button>
                      ))}
                    </div>
                    {handover && (
                      <div style={{ fontSize: 12, background: "#f8fafc", padding: 10, borderRadius: 8 }}>
                        <div><strong>Handover Contract:</strong> {handover.eventCode} (Rev {handover.eventRevision}, Approved Rev {handover.approvedRevision ?? "—"})</div>
                        <div><strong>Sessions:</strong> {handover.sessions.length} · <strong>Pinned Menu Lines:</strong> {handover.pinnedMenuLines.length} · <strong>Preliminary Materials:</strong> {handover.preliminaryMaterialRequirements.length}</div>
                        {handover.outstandingWarnings.length > 0 && (
                          <div style={{ color: "#b45309", marginTop: 4 }}>Warnings: {handover.outstandingWarnings.join(" | ")}</div>
                        )}
                        <div style={{ marginTop: 8 }}>
                          <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={() => { rememberActiveEvent(selectedEvent.id, selectedEvent.eventCode); onOpenWorkspace("mrp"); }}>
                            Launch Event MRP
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                </div>
                </>
              )}

              {eventTab === "live" && (
                <section className="cs2-card" data-testid="event-live-panel-wrap">
                  <CulinaryEventLivePanel
                    event={selectedEvent}
                    form={form}
                    onFormChange={setForm}
                    onEventUpdated={(updated) => {
                      setSelectedEvent(updated);
                      syncFormFromEvent(updated);
                    }}
                    onOpenReconcile={() => handleTabSelect("reconcile")}
                  />
                </section>
              )}

              {eventTab === "reconcile" && (
                <section className="aep-panel aep-reconcile-shell" data-testid="event-reconcile-panel-wrap">
                  <header className="aep-panel__head">
                    <div>
                      <h3>Reconciliation &amp; Closure</h3>
                      <p className="aep-panel__hint">
                        Align actual guests, waste, leftovers, and operational closure for {selectedEvent.eventCode}. Amounts use AED.
                      </p>
                    </div>
                  </header>
                  <CulinaryEventReconcilePanel event={selectedEvent} />
                </section>
              )}

              </div>

              {assistantOpen ? (
              <aside className="rcs-intel" data-testid="event-culinary-assistant">
                <div className="rcs-intel__head">
                  <h3>Culinary Intelligence</h3>
                  <button
                    type="button"
                    className="rcs-icon-btn"
                    title="Hide Culinary Intelligence"
                    aria-label="Hide Culinary Intelligence"
                    onClick={() => setAssistantOpen(false)}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                </div>
                <div className="rcs-intel__body">
                  <p>Ask for menu, guest, or budget changes. SILA proposes the impact before you apply.</p>
                  <div className="rcs-intel__chips">
                    {["Increase guests to 750", "Reduce food cost by 15%", "Make the menu more continental", "Add two vegetarian options"].map((q) => (
                      <button key={q} type="button" onClick={() => setAssistantPrompt(q)}>{q}</button>
                    ))}
                  </div>
                  <div className="rcs-intel__prompt">
                    <textarea
                      value={assistantPrompt}
                      onChange={(e) => setAssistantPrompt(e.target.value)}
                      placeholder="e.g. Replace chicken with fish"
                      rows={3}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="sila-studio-btn sila-studio-btn--secondary"
                      disabled={!assistantPrompt.trim() || recalcBusy}
                      onClick={() => void handleAssistantApply()}
                    >
                      Compare
                    </button>
                    <button
                      type="button"
                      className="sila-studio-btn sila-studio-btn--primary"
                      disabled={!assistantProposal || recalcBusy}
                      onClick={async () => {
                        if (!assistantProposal) return;
                        setRecalcBusy(true);
                        try {
                          await assistantProposal.apply();
                          setAssistantProposal(null);
                          setAssistantPrompt("");
                        } finally {
                          setRecalcBusy(false);
                        }
                      }}
                    >
                      Apply
                    </button>
                    <button
                      type="button"
                      className="sila-studio-btn sila-studio-btn--secondary"
                      onClick={() => {
                        setAssistantProposal(null);
                        setAssistantPrompt("");
                      }}
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      className="sila-studio-btn sila-studio-btn--secondary"
                      disabled={!selectedEvent}
                      onClick={() => {
                        if (!selectedEvent) return;
                        void openEvent(selectedEvent.id);
                        setAssistantProposal(null);
                        toastService.info("Reloaded current draft.");
                      }}
                    >
                      Undo
                    </button>
                  </div>
                  {assistantProposal ? (
                    <div className="aep-assistant-compare" data-testid="event-assistant-compare">
                      <strong>{assistantProposal.summary}</strong>
                      <div><em>Current</em> {assistantProposal.currentPlan}</div>
                      <div><em>Proposed</em> {assistantProposal.proposedPlan}</div>
                      <div><em>Cost</em> {assistantProposal.costDelta}</div>
                      <div><em>Portions</em> {assistantProposal.portionDelta}</div>
                      <div><em>Stock</em> {assistantProposal.stockImpact}</div>
                      <div><em>Procurement</em> {assistantProposal.procurementImpact}</div>
                    </div>
                  ) : null}
                </div>
              </aside>
              ) : null}
            </div>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default CulinaryEventPlannerWorkspace;
