import { useState, type FormEvent } from 'react'
import { MapPin, Users } from 'lucide-react'
import { useT } from '../../i18n'
import { Button, Card, Chip, Sheet } from '../../ui'
import type { ApiErrorKind } from '../../lib/api/client'
import type { GroupScreenProps } from './Group.types'
import '../screens.css'

const ERROR_KEY = {
  notFound: 'group.errNotFound',
  full: 'group.errFull',
  rateLimited: 'group.errRateLimited',
  network: 'group.errNetwork',
  unknown: 'group.errUnknown',
} as const satisfies Record<ApiErrorKind, string>

/** Sheet-ul „Grupul meu”: creează grup, intră cu cod, alege zona, vezi punctul de întâlnire. */
export function GroupView(props: GroupScreenProps) {
  const { t } = useT()
  const { open, onClose, code, zoneId, zones, memberCount, zoneCounts, meeting, pending, error, onCreate, onJoin, onChooseZone, onLeave } = props
  const [draft, setDraft] = useState('')

  const submitJoin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (draft.trim()) onJoin(draft)
  }

  return (
    <Sheet open={open} onClose={onClose} title={t('group.title')} description={t('group.intro')}>
      <div className="ps-stack">
        {code === null ? (
          <>
            <section aria-labelledby="group-create" className="ps-stack">
              <h3 id="group-create" className="ps-section__title">{t('group.createTitle')}</h3>
              <Button block variant="live" onClick={onCreate} disabled={pending} icon={<Users size={18} aria-hidden="true" />}>
                {t('group.create')}
              </Button>
            </section>
            <form className="ps-stack" onSubmit={submitJoin} aria-labelledby="group-join">
              <h3 id="group-join" className="ps-section__title">{t('group.joinTitle')}</h3>
              <label className="ps-field">
                <span className="ps-meta">{t('group.codeLabel')}</span>
                <input
                  className="ps-input"
                  value={draft}
                  maxLength={6}
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={t('group.codeHint')}
                  onChange={(e) => setDraft(e.target.value)}
                />
              </label>
              <Button type="submit" variant="secondary" block disabled={pending || draft.trim().length === 0}>
                {t('group.join')}
              </Button>
            </form>
          </>
        ) : (
          <>
            <Card padding="lg">
              <div className="ps-stack">
                <p className="ps-eyebrow">{t('group.codeLabel')}</p>
                <p className="ps-next__artist ps-num" aria-label={code.split('').join(' ')}>{code}</p>
                <p className="ps-meta">{t('group.codeShare')}</p>
                <p className="ps-meta">{memberCount === 1 ? t('group.memberOne') : t('group.memberMany', { n: memberCount ?? 0 })}</p>
              </div>
            </Card>

            <section aria-labelledby="group-zone" className="ps-stack">
              <h3 id="group-zone" className="ps-section__title">{t('group.zoneTitle')}</h3>
              <div className="ps-quick" role="group" aria-label={t('group.zoneAria')}>
                {zones.map((z) => (
                  <Chip
                    key={z.id}
                    selected={zoneId === z.id}
                    aria-busy={pending || undefined}
                    onClick={() => onChooseZone(z.id)}
                    icon={<MapPin size={16} aria-hidden="true" />}
                  >
                    {z.name}
                    {zoneCounts[z.id] ? <span className="ps-meta"> · {t('group.zoneCount', { n: zoneCounts[z.id] })}</span> : null}
                  </Chip>
                ))}
              </div>
              {zoneId === null ? <p className="ps-meta">{t('group.zoneNone')}</p> : null}
            </section>

            <section aria-labelledby="group-meet" className="ps-stack">
              <h3 id="group-meet" className="ps-section__title">{t('group.meetingTitle')}</h3>
              {meeting ? (
                <p className="ps-meta">{t('group.meetingText', { zone: meeting.name, min: Math.round(meeting.minutes) })}</p>
              ) : (
                <p className="ps-meta">{t('group.meetingNone')}</p>
              )}
              <p className="ps-meta">{t('group.refresh')}</p>
            </section>

            <Button variant="ghost" onClick={onLeave}>{t('group.leave')}</Button>
          </>
        )}

        {error ? (
          <p className="ps-note ps-note--warn" role="status">{t(ERROR_KEY[error])}</p>
        ) : null}
      </div>
    </Sheet>
  )
}
