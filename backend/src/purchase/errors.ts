export class EventoIndisponivelError extends Error {
  constructor() {
    super('event_not_available');
  }
}

export class SemVagaError extends Error {
  constructor() {
    super('sold_out');
  }
}
