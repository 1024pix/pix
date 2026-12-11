export default function (schema) {
  const overview = schema.exploreIaCombinedCourseParticipationOverviews.first();

  if (overview) {
    return overview;
  }

  return schema.exploreIaCombinedCourseParticipationOverviews.create({ shouldDisplayBanner: false });
}
