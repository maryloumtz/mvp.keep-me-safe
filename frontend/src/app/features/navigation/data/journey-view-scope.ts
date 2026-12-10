/** A journey revision is meaningful only inside one authenticated viewer and journey. */
export class JourneyViewScope {
  private identity = '';
  private journeyId = '';
  private generation = 0;
  select(identity: string, journeyId: string): boolean {
    if (this.identity === identity && this.journeyId === journeyId) return false;
    this.identity = identity;
    this.journeyId = journeyId;
    this.generation++;
    return true;
  }
  capture(): number {
    return this.generation;
  }
  accepts(generation: number): boolean {
    return generation === this.generation;
  }
}
