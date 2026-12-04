// Unit tests must never reach a database
process.env.DATABASE_URL = 'postgres://should.not.reach.db.in.unit.tests';
process.env.JOBS_DATABASE_URL = 'postgres://should.not.reach.db.in.unit.tests';
process.env.DATAMART_DATABASE_URL = 'postgres://should.not.reach.db.in.unit.tests';
process.env.DATAWAREHOUSE_DATABASE_URL = 'postgres://should.not.reach.db.in.unit.tests';
process.env.REDIS_URL = '';
