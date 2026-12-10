import React from "react";
import type { AutonomousPlanStage } from "./culinaryEventAutonomousPlanner";
import "./CulinaryEventStudioPanels.css";

interface CulinaryEventJourneyBarProps {
  stages: AutonomousPlanStage[];
  visible?: boolean;
  title?: string;
}

const CulinaryEventJourneyBar: React.FC<CulinaryEventJourneyBarProps> = ({
  stages,
  visible = true,
  title = "Event preparation journey",
}) => {
  if (!visible || stages.length === 0) return null;
  const done = stages.filter((s) => s.status === "done" || s.status === "skipped").length;
  const running = stages.find((s) => s.status === "running");
  const failed = stages.find((s) => s.status === "failed");
  const pct = Math.round((done / stages.length) * 100);

  return (
    <div className="aep-journey" data-testid="event-prepare-journey" role="status" aria-live="polite">
      <div className="aep-journey__head">
        <strong>{title}</strong>
        <span>
          {failed ? "Needs attention" : running ? running.label : done === stages.length ? "Ready" : `${done}/${stages.length}`}
        </span>
      </div>
      <div className="aep-journey__track" aria-hidden>
        <div className="aep-journey__fill" style={{ width: `${pct}%` }} />
      </div>
      <ol className="aep-journey__steps">
        {stages.map((stage) => (
          <li key={stage.id} className={`aep-journey__step is-${stage.status}`} title={stage.detail || stage.label}>
            <span className="aep-journey__dot" />
            <span className="aep-journey__label">{stage.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};

export default CulinaryEventJourneyBar;
