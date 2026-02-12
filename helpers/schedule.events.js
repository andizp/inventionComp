// helpers/schedule.events.js
const db = require('../scripts/db.js');

// helper buat notifikasi (simple)
function createNotification({ user_id=null, target_role=null, title, body, type='announcement', expires_at=null }, cb) {
  const sql = 'INSERT INTO notifications (user_id, target_role, title, body, type, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())';
  db.query(sql, [user_id, target_role, title, body, type, expires_at], (err, result) => {
    if (err) console.error('createNotification error', err);
    if (typeof cb === 'function') cb(err, result);
  });
}

// tandai event sebagai fired (insert into schedule_events)
function markEventFired(scheduleId, eventKey, cb) {
  const sql = 'INSERT INTO schedule_events (schedule_id, event_key, event_at, created_at) VALUES (?, ?, NOW(), NOW())';
  db.query(sql, [scheduleId, eventKey], (err) => {
    // ignore duplicate key errors (already fired)
    if (err) {
      if (err.code === 'ER_DUP_ENTRY') return cb && cb(null, false);
      console.error('markEventFired error', err);
      return cb && cb(err);
    }
    cb && cb(null, true);
  });
}

// cek apakah event sudah fired
function isEventFired(scheduleId, eventKey, cb) {
  const sql = 'SELECT id FROM schedule_events WHERE schedule_id = ? AND event_key = ? LIMIT 1';
  db.query(sql, [scheduleId, eventKey], (err, rows) => {
    if (err) return cb(err);
    cb(null, !!(rows && rows.length));
  });
}

// Core: periksa semua schedule dan fire events yang perlu
// options: deadlineWarningHours (mis. 24) untuk notifikasi sebelum berakhir
function checkAndFireAll(options = {}, cb) {
  const deadlineWarningHours = options.deadlineWarningHours || 24; // 24 jam default
  // ambil semua schedules enabled
  db.query('SELECT * FROM schedules WHERE enabled = 1', (err, schedules) => {
    if (err) {
      console.error('checkAndFireAll - fetch schedules error', err);
      return cb && cb(err);
    }

    const now = new Date();
    const toDo = [];

    (schedules || []).forEach(s => {
      const starts = s.starts_at ? new Date(s.starts_at) : null;
      const ends = s.ends_at ? new Date(s.ends_at) : null;
      // 1) event 'started' => when starts <= now && not fired
      if (starts && starts <= now && (!ends || ends >= now)) {
        toDo.push({ schedule: s, event: 'started' });
      }
      // 2) event 'deadline_warning' => when ends within deadlineWarningHours and now < ends
      if (ends) {
        const diffMs = ends - now;
        const diffH = diffMs / (1000 * 60 * 60);
        if (diffH > 0 && diffH <= deadlineWarningHours) {
          toDo.push({ schedule: s, event: 'deadline_warning' });
        }
      }
    });

    // process sequentially to avoid DB overload
    (function next(i){
      if (i >= toDo.length) return cb && cb(null, { fired: i });
      const job = toDo[i];
      const s = job.schedule;
      const key = job.event;

      // check if already fired
      isEventFired(s.id, key, (err, fired) => {
        if (err) {
          console.error('isEventFired err', err);
          return next(i+1);
        }
        if (fired) return next(i+1);

        // create notifications according to event type
        if (key === 'started') {
          // contoh: jadwal mulai => broadcast ke semua / specific role
          const title = `${s.name} dimulai`;
          const body = `${s.name} telah dimulai sejak ${s.starts_at}. Silakan cek fitur terkait.`;
          createNotification({ user_id: null, target_role: null, title, body, type: 'schedule' }, (err2) => {
            if (err2) console.error('createNotification started err', err2);
            markEventFired(s.id, key, () => next(i+1));
          });
        } else if (key === 'deadline_warning') {
          const title = `${s.name} akan berakhir dalam ${deadlineWarningHours} jam`;
          const body = `Perhatian: ${s.name} akan berakhir pada ${s.ends_at}. Segera lakukan tindakan jika perlu.`;
          createNotification({ user_id: null, target_role: null, title, body, type: 'deadline' }, (err2) => {
            if (err2) console.error('createNotification deadline err', err2);
            markEventFired(s.id, key, () => next(i+1));
          });
        } else {
          // unknown event -> skip
          next(i+1);
        }
      });
    })(0);
  });
}

module.exports = {
  createNotification,
  markEventFired,
  isEventFired,
  checkAndFireAll
};
