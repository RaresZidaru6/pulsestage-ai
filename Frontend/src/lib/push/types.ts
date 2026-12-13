/** Contractele Web Push (oglindă a `backend/schemas/push.py`). Doar adăugiri, fără identificatori personali. */
export interface PushKeyResponse {
  public_key: string
}

export interface PushSubscribeBody {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

export interface PushOkResponse {
  ok: boolean
  subscribed: boolean
}

export interface PushUnsubscribeResponse {
  ok: boolean
  removed: boolean
}
