// test/statement.coverage.juri.test.js
const { expect } = require('chai');
const request = require('supertest');
const makeApp = require('./_makeApp'); // helper Anda — men-boot express app dengan stubs

describe('Statement Coverage: POST /juri/penilaian (create penilaian)', () => {
  it('harus menyimpan penilaian (INSERT INTO penilaian) dan mengembalikan id', async () => {
    const queries = [];
    const dbMock = {
      query: (sql, params, cb) => {
        // normalize arguemnts: sometimes params optional
        if (typeof params === 'function') {
          cb = params;
          params = [];
        }
        queries.push(String(sql || '').trim().split('\n')[0]);
        // simulate insert to penilaian
        if (/INSERT\s+INTO\s+penilaian/i.test(sql)) {
          return cb(null, { insertId: 101 });
        }
        // generic success
        return cb(null, []);
      }
    };

    const app = makeApp({
      // sesuaikan routePath dengan file route juri Anda (bisa ../routes/juri atau ../routes/juri.routes.js)
      routePath: '../routes/juri.routes',
      stubs: {
        '../scripts/db.js': dbMock
      },
      sessionData: { userId: 7, role: 'juri' }
    });

    const payload = {
      pendaftaran_id: 42,
      skor_kreativitas: 4,
      skor_usability: 3,
      skor_impact: 4,
      skor_kualitas: 4,
      skor_presentasi: 5,
      skor_total: 20,
      komentar: 'Baik'
    };

    const res = await request(app).post('/juri/penilaian').send(payload);
    // handler bisa mengembalikan 200 atau 201 tergantung implementasi
    expect([200, 201]).to.include(res.status);
    // expecting JSON { ok:true, penilaianId: 101 } atau serupa
    expect(res.body).to.have.property('ok', true);
    expect(res.body).to.have.property('penilaianId', 101);

    // ensure INSERT hit penilaian
    expect(queries.some(q => /INSERT\s+INTO\s+penilaian/i.test(q))).to.be.true;
  });
});
