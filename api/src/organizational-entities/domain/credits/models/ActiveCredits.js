export class ActiveCredits {
  #lots;

  constructor(creditsLotBalances = []) {
    this.#lots = creditsLotBalances
      .filter((lot) => lot.isActive)
      .toSorted((a, b) => new Date(a.expirationDate) - new Date(b.expirationDate) || a.id - b.id);

    const lotWithoutConsumedCount = this.#lots.find((lot) => lot.consumedCount === undefined);
    if (lotWithoutConsumedCount) {
      throw new Error(`Le lot ${lotWithoutConsumedCount.id} a été chargé sans son nombre de crédits consommés.`);
    }
  }

  get lotIds() {
    return this.#lots.map((lot) => lot.id);
  }

  get lotToCharge() {
    return this.#lots.find((lot) => lot.hasRemainingCapacity) ?? null;
  }

  get total() {
    let total = 0;
    for (const lot of this.#lots) {
      total += lot.count;
    }
    return total;
  }

  get consumed() {
    let consumed = 0;
    for (const lot of this.#lots) {
      consumed += lot.consumedCount;
    }
    return consumed;
  }

  get available() {
    return Math.max(0, this.total - this.consumed);
  }
}
