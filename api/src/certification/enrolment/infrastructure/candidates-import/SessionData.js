import dayjs from 'dayjs';

import { toFrenchDate } from '../../../../shared/infrastructure/utils/date-utils.ts';

class SessionData {
  constructor({ id, date, time, address, room, examiner }) {
    this.id = id;
    this.address = address;
    this.date = date;
    this.examiner = examiner;
    this.room = room;
    this.startTime = dayjs(time, 'HH:mm').format('HH:mm');
    this.date = toFrenchDate(date);
  }

  static fromSession(session) {
    return new SessionData(session);
  }
}

export { SessionData };
