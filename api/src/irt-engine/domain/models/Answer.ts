export class Answer {
  id: string;
  challengeId: string;
  private readonly _isOk: boolean;

  constructor({ id, challengeId, isOk }: { id: string; challengeId: string; isOk: boolean }) {
    this.id = id;
    this.challengeId = challengeId;
    this._isOk = isOk;
  }

  isOk(): boolean {
    return this._isOk;
  }
}
