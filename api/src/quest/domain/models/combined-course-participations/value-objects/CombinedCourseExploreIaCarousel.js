
export class CombinedCourseExploreIaCarousel {
  isExploreIaInProgress;
  cards;

  constructor({
    isExploreIaInProgress,
    combinedCourses = [],
    combinedCourseBlueprints = [],
    participations = [],
  }) {
    this.isExploreIaInProgress = isExploreIaInProgress;
    
    if (!isExploreIaInProgress) {
      this.cards = [];
      return;
    }

    const firstCards = participations.map((participation) => {
      const combinedCourse = combinedCourses.find(combinedCourse => combinedCourse.id === participation.referenceId)
      const combinedCourseBlueprint = combinedCourseBlueprints.find(combinedCourseBlueprint => combinedCourseBlueprint.combinedCourseId === combinedCourse.id)
      return {
        status: participation.status,
        title: combinedCourse.name,
        illustration: combinedCourse.illustration,
        durationSpan: combinedCourseBlueprint.durationSpan,
        code: combinedCourse.code
      }
    })

    // TODO construct rest of the cards with combinedCourses without participation by .env order
    // TODO indexes to calculate with front order rule
    this.cards = [...firstCards];
  }
}
