export default function (schema, request) {
  return schema.certificationCourses.find(request.params.id);
}
