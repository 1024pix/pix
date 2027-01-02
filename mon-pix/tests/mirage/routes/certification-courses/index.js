import getCertificationCourse from './get-certification-course';
import postCertificationCourse from './post-certification-course';

export default function index(config) {
  config.get('/certification-courses/:id', getCertificationCourse);
  config.post('/certification-courses', postCertificationCourse);
}
