/**
 * A draw was called off after Generate was pressed but before anything was
 * sent or saved. It is not a failure: the typing is simply still a draft.
 */
export class DrawCancelled extends Error {
  constructor() {
    super('The draw was cancelled before it began.');
    this.name = 'DrawCancelled';
  }
}
