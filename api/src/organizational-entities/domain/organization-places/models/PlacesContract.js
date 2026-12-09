export class PlacesContract {
  #activeLots;

  constructor(placesLots = []) {
    this.#activeLots = placesLots.filter((placesLot) => placesLot.isActive);
  }

  get hasActiveLot() {
    return this.#activeLots.length > 0;
  }

  get maxExpirationDate() {
    if (!this.hasActiveLot) return null;

    const expirationDates = this.#activeLots.map(({ expirationDate }) => expirationDate);

    return expirationDates.toSorted((a, b) => new Date(b) - new Date(a))[0];
  }

  isRunningOn(date) {
    if (!this.maxExpirationDate) return false;

    return new Date(date) <= new Date(this.maxExpirationDate);
  }

  endsBefore(date) {
    if (!this.maxExpirationDate) return false;

    return new Date(date) > new Date(this.maxExpirationDate);
  }
}
