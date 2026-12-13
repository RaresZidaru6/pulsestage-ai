import { Sheet, Segmented } from '../../ui'
import { Button } from '../../ui'
import { useT, type Lang } from '../../i18n'
import { ConsentSwitch } from '../ConsentSwitch'
import { ExplorerBadgeCard } from '../Explorer/ExplorerBadge.view'
import type { MapVariant } from '../Map/Map.types'
import type { ThemePreference } from '../../ui/themeCore'
import type { SettingsSheetProps } from './Settings.types'
import '../screens.css'

/** Setări: temă Day/Night/Sistem, tipul de hartă, limba, acordul de contribuție, zona curentă. */
export function SettingsSheet({ open, onClose, theme, onThemeChange, mapVariant, onMapVariantChange, consent, onConsentChange, zones, locationId, onLocationChange, onReplayOnboarding, lang, onLangChange, badge, version }: SettingsSheetProps) {
  const { t: tr } = useT()
  return (
    <Sheet open={open} onClose={onClose} title={tr('settings.title')}>
      <div className="ps-stack ps-stack--lg">
        <section className="ps-stack" aria-labelledby="set-theme">
          <h3 id="set-theme" className="ps-section__title">{tr('settings.appearance')}</h3>
          <Segmented<ThemePreference>
            ariaLabel={tr('settings.theme')}
            value={theme}
            onChange={onThemeChange}
            options={[
              { value: 'day', label: tr('settings.themeDay') },
              { value: 'night', label: tr('settings.themeNight') },
              { value: 'system', label: tr('settings.themeSystem') },
            ]}
          />
          <p className="ps-meta">{tr('settings.motionNote')}</p>
        </section>

        <section className="ps-stack" aria-labelledby="set-map">
          <h3 id="set-map" className="ps-section__title">{tr('settings.map')}</h3>
          <Segmented<MapVariant>
            ariaLabel={tr('settings.mapType')}
            value={mapVariant}
            onChange={onMapVariantChange}
            options={[
              { value: 'vector', label: tr('settings.mapVector') },
              { value: 'official', label: tr('settings.mapOfficial') },
            ]}
          />
        </section>

        {onLangChange && lang && (
          <section className="ps-stack" aria-labelledby="set-lang">
            <h3 id="set-lang" className="ps-section__title">{tr('settings.language')}</h3>
            <Segmented<Lang>
              ariaLabel={tr('settings.languageAria')}
              value={lang}
              onChange={onLangChange}
              options={[
                { value: 'ro', label: 'Română' },
                { value: 'en', label: 'English' },
              ]}
            />
          </section>
        )}

        <section className="ps-stack" aria-labelledby="set-loc">
          <h3 id="set-loc" className="ps-section__title">{tr('settings.where')}</h3>
          <label className="ps-field">
            <span className="ps-meta">{tr('settings.zoneField')}</span>
            <select className="ps-input" value={locationId} onChange={(event) => onLocationChange(event.target.value)}>
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>{zone.name}</option>
              ))}
            </select>
          </label>
        </section>

        {badge && (
          <section className="ps-stack" aria-labelledby="set-badge">
            <h3 id="set-badge" className="ps-section__title">{tr('settings.badge')}</h3>
            <ExplorerBadgeCard badge={badge} />
          </section>
        )}

        <section className="ps-stack" aria-labelledby="set-priv">
          <h3 id="set-priv" className="ps-section__title">{tr('settings.privacy')}</h3>
          <ConsentSwitch checked={consent} onChange={onConsentChange} label={tr('consent.label')} description={tr('settings.consentDesc')} />
        </section>

        <Button variant="secondary" onClick={onReplayOnboarding}>{tr('settings.replay')}</Button>
        {version && <p className="ps-meta">{version}</p>}
      </div>
    </Sheet>
  )
}
