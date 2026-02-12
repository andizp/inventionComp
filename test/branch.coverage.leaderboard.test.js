// test/branch.coverage.leaderboard.test.js
const { expect } = require('chai');
const request = require('supertest');
const makeApp = require('./_makeApp');

describe('Branch Coverage: GET /leaderboard access checks', () => {
  it('harus menolak (tampilkan pesan) bila bukan admin dan fase bukan announcement', async () => {
    const dbMock = {
      query: (sql, params, cb) => {
        // simulate no active schedule -> empty result
        if (/FROM\s+schedules/i.test(String(sql))) return cb(null, []);
        return cb(null, []);
      }
    };

    const app = makeApp({
      routePath: '../routes/leaderboard.routes', // sesuaikan jika beda
      stubs: { '../scripts/db.js': dbMock },
      sessionData: { userId: 12, role: 'user' }
    });

    const res = await request(app).get('/leaderboard');
    // route mengembalikan halaman dengan pesan "Leaderboard hanya ditampilkan saat fase Pengumuman..."
    expect(res.status).to.equal(200);
    expect(res.text).to.include('Leaderboard hanya ditampilkan');
  });

  it('harus menampilkan leaderboard bila fase announcement aktif (non-admin allowed)', async () => {
    const dbMock = {
      query: (sql, params, cb) => {
        const s = String(sql || '').toLowerCase();
        if (s.includes('select slug from schedules')) {
          return cb(null, [{ slug: 'announcement', published: 1 }]);
        }
        // simulate queryLeaderboard SQL - return couple rows
        if (s.trim().startsWith('select') && s.includes('avg(pn.skor_total)')) {
          return cb(null, [
            { id: 1, nama_pendaftar: 'A', nama_produk: 'Prod A', bidang: 'Tech', avg_total: 9.5, num_scores: 3 },
            { id: 2, nama_pendaftar: 'B', nama_produk: 'Prod B', bidang: 'Health', avg_total: 8.2, num_scores: 2 }
          ]);
        }
        return cb(null, []);
      }
    };

    const app = makeApp({
      routePath: '../routes/leaderboard.routes',
      stubs: { '../scripts/db.js': dbMock },
      sessionData: { userId: 99, role: 'user' }
    });

    const res = await request(app).get('/leaderboard');
    expect(res.status).to.equal(200);
    // should contain table header and product names returned by mock
    expect(res.text).to.include('Avg Total');
    expect(res.text).to.include('Prod A');
    expect(res.text).to.include('Prod B');
  });

  it('harus menampilkan leaderboard untuk admin meskipun fase bukan announcement', async () => {
    const dbMock = {
      query: (sql, params, cb) => {
        const s = String(sql || '').toLowerCase();
        // no active schedule (null)
        if (s.includes('select slug from schedules')) return cb(null, []);
        if (s.trim().startsWith('select') && s.includes('avg(pn.skor_total)')) {
          return cb(null, [{ id: 5, nama_pendaftar: 'AdminView', nama_produk: 'Adm Prod', bidang: 'X', avg_total: 7.0, num_scores: 1 }]);
        }
        return cb(null, []);
      }
    };

    const app = makeApp({
      routePath: '../routes/leaderboard.routes',
      stubs: { '../scripts/db.js': dbMock },
      sessionData: { userId: 1, role: 'admin' }
    });

    const res = await request(app).get('/leaderboard');
    expect(res.status).to.equal(200);
    expect(res.text).to.include('Adm Prod');
  });
});
