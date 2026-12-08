import React, { useMemo, useState } from 'react';
import { getEnquiries } from '../../../../remote-buyer/src/api/silaMe/silaStockCountApi';
import { getInventoryHome } from '../../../../remote-buyer/src/api/silaMe/silaInventoryApi';
import ScreenHeader from '../../components/ScreenHeader';
import LocationPicker from '../../components/LocationPicker';
import { MobileIcon, type MobileIconName } from '../../components/MobileIcons';
import { Empty, ErrorNotice, Loading, OfflineBanner } from '../../components/StateViews';
import { useAccess } from '../../access';
import { useMyLocation } from '../../location';
import { useGo } from '../../navigation';
import { useLoad } from '../../useLoad';
import { loadKitchenOfflineQueue } from '../../kitchen/kitchenOfflineQueue';
import { resolveKitchenVoiceIntent } from '../../kitchen/kitchenVoiceIntents';
import './TodaysKitchen.css';

interface ActionTile {
  label: string;
  icon: MobileIconName;
  to: string;
  show: boolean;
  role: 'chef' | 'exec' | 'both';
}

const TodaysKitchenScreen: React.FC = () => {
  const go = useGo();
  const { can, person } = useAccess();
  const { locations, location, setLocationId, loading: locLoading, error: locError } = useMyLocation();
  const home = useLoad(
    () => getInventoryHome(location?.id),
    location ? `tk-home-${location.id}` : null,
  );
  const enquiries = useLoad(
    () => getEnquiries(undefined, 0, 50),
    location ? `tk-enq-${location.id}` : null,
  );
  const offline = useMemo(() => loadKitchenOfflineQueue(), [home.data, enquiries.data]);
  const [voiceText, setVoiceText] = useState('');
  const [voicePreview, setVoicePreview] = useState(() => resolveKitchenVoiceIntent(''));
  const [confirmed, setConfirmed] = useState(false);

  const isExec =
    /exec|executive|chef de cuisine|cost controller|manager/i.test(person?.roleName ?? '') ||
    can.approveCount;

  const tiles: ActionTile[] = [
    { label: "Today's Events", icon: 'recipes', to: 'menu/planning', show: true, role: 'both' },
    { label: 'Kitchen Inventory', icon: 'inventory', to: 'inventory/stock', show: can.viewInventory, role: 'both' },
    { label: 'Material Request', icon: 'purchaseOrders', to: 'inventory/purchase-requests', show: can.viewInventory, role: 'chef' },
    { label: 'Stock Count', icon: 'inventory', to: 'inventory/counts', show: can.viewInventory, role: 'chef' },
    { label: 'Consumption', icon: 'recipes', to: 'menu/consumption', show: can.viewMenuEngineering || can.viewInventory, role: 'chef' },
    { label: 'Production', icon: 'recipes', to: 'recipes', show: can.manageRecipe || can.viewInventory, role: 'chef' },
    { label: 'Waste Entry', icon: 'inventory', to: 'inventory/adjustments/new', show: can.postAdjustment || can.viewInventory, role: 'chef' },
    { label: 'Shortage Enquiries', icon: 'approvals', to: 'tasks', show: true, role: 'both' },
    { label: 'Chef Justification', icon: 'approvals', to: 'tasks', show: true, role: 'chef' },
    { label: 'Daily Closing', icon: 'inventory', to: 'inventory/counts', show: can.viewInventory, role: 'both' },
    { label: 'Pending Approvals', icon: 'approvals', to: 'tasks', show: isExec, role: 'exec' },
    { label: 'SILA Voice', icon: 'scan', to: 'purchasing/voice-po', show: true, role: 'both' },
  ].filter((tile) => tile.show && (tile.role === 'both' || (isExec ? tile.role === 'exec' || tile.role === 'both' : tile.role === 'chef' || tile.role === 'both')));

  const openEnquiries = (enquiries.data ?? []).filter(
    (row) => !['ACCEPTED', 'REJECTED', 'CLOSED'].includes(String(row.status).toUpperCase()),
  );

  return (
    <>
      <ScreenHeader title="Today's Kitchen" eyebrow="CULINARY INTELLIGENCE" back />
      <div className="sm-screen tk-screen">
        <OfflineBanner />
        {locLoading && <Loading text="Loading kitchen…" />}
        {locError && <ErrorNotice message={locError} />}
        {location && locations.length > 1 && (
          <LocationPicker label="Kitchen / location" locations={locations} value={location.id} onChange={setLocationId} />
        )}
        {location && locations.length <= 1 && (
          <p className="sm-muted">{location.locationName} · {location.propertyName}</p>
        )}

        <section className="sm-section" aria-label="Kitchen snapshot">
          <h2>Kitchen snapshot</h2>
          {home.loading && <Loading />}
          {home.error && <ErrorNotice message={home.error} onRetry={home.reload} />}
          <div className="tk-kpis">
            <div><strong>{home.data?.openEnquiries ?? openEnquiries.length}</strong><span>Open enquiries</span></div>
            <div><strong>{home.data?.openAlerts ?? 0}</strong><span>Alerts</span></div>
            <div><strong>{offline.filter((o) => o.status !== 'SYNCHRONIZED').length}</strong><span>Offline drafts</span></div>
          </div>
        </section>

        <section className="sm-section" aria-label="Today's Kitchen actions">
          <h2>{isExec ? 'Executive Chef' : 'Chef'} actions</h2>
          <div className="tk-grid">
            {tiles.map((tile) => (
              <button key={tile.label} type="button" className="tk-tile" onClick={() => go(tile.to)}>
                <MobileIcon name={tile.icon} />
                <span>{tile.label}</span>
              </button>
            ))}
          </div>
          {tiles.length === 0 && <Empty text="No kitchen actions available for your role." />}
        </section>

        <section className="sm-section" aria-label="Shortage enquiries">
          <h2>Shortage enquiries</h2>
          {enquiries.loading && <Loading />}
          {enquiries.error && <ErrorNotice message={enquiries.error} onRetry={enquiries.reload} />}
          {openEnquiries.length === 0 && !enquiries.loading && <Empty text="No open shortage enquiries." />}
          <ul className="sm-list">
            {openEnquiries.slice(0, 8).map((enq) => (
              <li key={enq.id}>
                <button type="button" className="sm-list__btn" onClick={() => go(`tasks/enquiries/${enq.id}`)}>
                  <strong>{enq.materialName}</strong>
                  <span className="sm-meta">
                    {enq.enquiryNumber} · shortage {enq.shortageQty} {enq.uom} · {enq.status}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="sm-section" aria-label="SILA Voice kitchen">
          <h2>SILA Voice · kitchen</h2>
          <p className="sm-muted">Speech is interpreted locally into a preview. Confirmation is required before any transaction.</p>
          <textarea
            className="tk-voice"
            rows={2}
            placeholder='e.g. "Confirm chicken stock is zero"'
            value={voiceText}
            onChange={(e) => {
              setVoiceText(e.target.value);
              setConfirmed(false);
              setVoicePreview(resolveKitchenVoiceIntent(e.target.value));
            }}
          />
          <div className="tk-preview">
            <strong>{voicePreview.intent}</strong>
            <span>{voicePreview.summary}</span>
            {voicePreview.missing.length > 0 && (
              <span className="sm-notice sm-notice--warning">Missing: {voicePreview.missing.join(', ')}</span>
            )}
          </div>
          {voicePreview.requiresConfirmation && (
            <button
              type="button"
              className="sm-btn"
              disabled={voicePreview.missing.length > 0 || confirmed}
              onClick={() => setConfirmed(true)}
            >
              {confirmed ? 'Confirmed locally — open related screen to post' : 'Confirm action preview'}
            </button>
          )}
          {confirmed && (
            <button type="button" className="sm-btn sm-btn--secondary" onClick={() => go('tasks')}>
              Continue in Tasks / Inventory
            </button>
          )}
        </section>
      </div>
    </>
  );
};

export default TodaysKitchenScreen;
