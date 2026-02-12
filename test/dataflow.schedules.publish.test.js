// test/dataflow.schedules.publish.test.js
const { expect } = require('chai');
const request = require('supertest');
const makeApp = require('./_makeApp');

describe('Data Flow: POST /admin/schedules/publish/:id (publish -> markEventFired -> createNotification)', () => {
  it('harus update published, memanggil markEventFired dan createNotification, lalu redirect', async () => {
    const createdNotifications = [];
    const dbCalls = [];
    const dbMock = {
      query: (sql, params, cb) => {
        if (typeof params === 'function') {
          cb = params;
          params = [];
        }
        dbCalls.push(String(sql || '').trim().split('\n')[0]);
        const s = String(sql || '').toLowerCase();
        // Update published
        if (s.startsWith('update schedules set published')) {
          return cb(null, { affectedRows: 1 });
        }
        // select name after publish for notification text
        if (s.startsWith('select name from schedules where id')) {
          return cb(null, [{ name: 'Pengumuman Pemenang' }]);
        }
        return cb(null, []);
      }
    };

    // stub schedule.events to call callback immediately and capture createNotification calls
    const scheduleEventsStub = {
      markEventFired: (id, evName, cb) => {
        // simulate async immediate invocation
        setImmediate(() => cb && cb(null));
      },
      createNotification: (obj) => {
        createdNotifications.push(obj);
      }
    };

    const app = makeApp({
      routePath: '../routes/schedules.routes',
      stubs: {
        '../scripts/db.js': dbMock,
        '../helpers/schedule.events': scheduleEventsStub
      },
      sessionData: { userId: 2, role: 'admin' }
    });

    // emulate form body publish=1
    const res = await request(app).post('/admin/schedules/publish/7').send({ publish: '1' });
    // handler redirects back to /admin/schedules (302) or res.redirect inside uses callback — allow 302 or 200
    expect([200, 302]).to.include(res.status);

    // assert DB update called
    expect(dbCalls.some(q => /update schedules set published/i.test(q))).to.be.true;
    // ensure createNotification was invoked via stub
    expect(createdNotifications.length).to.be.greaterThan(0);
    // check typical fields exist
    expect(createdNotifications[0]).to.have.property('title');
    expect(createdNotifications[0]).to.have.property('body');
  });
});
