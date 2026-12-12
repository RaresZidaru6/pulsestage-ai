import { Sheet, Segmented } from '../../ui'
import { Button } from '../../ui'
import { ConsentSwitch } from '../ConsentSwitch'
import type { MapVariant } from '../Map/Map.types'
import type { ThemePreference } from '../../ui/themeCore'
import type { SettingsSheetProps } from './Settings.types'
import '../screens.css'

/** Setări: temă Day/Night/Sistem, tipul de hartă, acordul de contribuție, zona curentă. */
export function SettingsSheet({ open, onClose, theme, onThemeChange, mapVariant, onMapVariantChange, consent, onConsentChange, zones, locationId, onLocationChange, onReplayOnboarding, version }: SettingsSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Setări">
      <div className="ps-stack ps-stack--lg">
        <section className="ps-stack" aria-labelledby="set-theme">
          <h3 id="set-theme" className="ps-section__title">Aspect</h3>
          <Segmented<ThemePreference>
            ariaLabel="Temă"
            value={theme}
            onChange={onThemeChange}
            options={[
              { value: 'day', label: 'Zi' },
              { value: 'night', label: 'Noapte' },
              { value: 'system', label: 'Sistem' },
            ]}
          />
          <p className="ps-meta">Animațiile se reduc automat dacă ai ales „mișcare redusă” în telefon.</p>
        </section>

        <section className="ps-stack" aria-labelledby="set-map">
          <h3 id="set-map" className="ps-section__title">Hartă</h3>
          <Segmented<MapVariant>
            ariaLabel="Tip hartă"
            value={mapVariant}
            onChange={onMapVariantChange}
            options={[
              { value: 'vector', label: 'Vectorială' },
              { value: 'official', label: 'Oficială' },
            ]}
          />
        </section>

        <section className="ps-stack" aria-labelledby="set-loc">
          <h3 id="set-loc" className="ps-section__title">Unde ești</h3>
          <label className="ps-field">
            <span className="ps-meta">Zona (aleasă manual, fără GPS)</span>
            <select className="ps-input" value={locationId} onChange={(event) => onLocationChange(event.target.value)}>
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>{zone.name}</option>
              ))}
            </select>
          </label>
        </section>

        <section className="ps-stack" aria-labelledby="set-priv">
          <h3 id="set-priv" className="ps-section__title">Confidențialitate</h3>
          <ConsentSwitch
            checked={consent}
            onChange={onConsentChange}
            label="Contribuie anonim la prognoză"
            description="Trimitem zona și concertele alese, fără date personale. Cifrele apar doar în grupuri de cel puțin 5 persoane."
          />
        </section>

        <Button variant="secondary" onClick={onReplayOnboarding}>Vezi din nou prezentarea</Button>
        {version && <p className="ps-meta">Versiune {version}</p>}
      </div>
    </Sheet>
  )
}
