/* pushNotif.js — 학생 페이지 공통 푸시 알림 체커
   어느 학생 페이지에 진입하든 미읽음 알림을 확인해 브라우저 push 표시.
   이미 표시한 알림은 localStorage(student_shownPushIds)로 추적해 중복 방지.
*/
(function () {
    const SHOWN_KEY = 'student_shownPushIds';
    const MAX_IDS   = 300;

    const PUSH_TYPES = new Set([
        'announcement_updated',
        'announcement_closed',
        'accepted', 'pass', 'passed',
        'rejected', 'fail',
        'pending'
    ]);

    const TYPE_TITLE = {
        'announcement_updated': '공고 수정 알림',
        'announcement_closed':  '공고 마감 알림',
        'accepted':  '🎉 합격 알림',
        'pass':      '🎉 합격 알림',
        'passed':    '🎉 합격 알림',
        'rejected':  '심사 결과 알림',
        'fail':      '심사 결과 알림',
        'pending':   '심사 결과 알림',
    };

    async function run() {
        if (!('Notification' in window) || Notification.permission !== 'granted') return;

        let user;
        try { user = JSON.parse(sessionStorage.getItem('studentUser') || 'null'); } catch(e) { return; }
        if (!user || !user.studentId) return;

        let shownIds;
        try { shownIds = new Set(JSON.parse(localStorage.getItem(SHOWN_KEY) || '[]')); } catch(e) { shownIds = new Set(); }

        try {
            const snap = await firebase.firestore()
                .collection('notifications')
                .where('recipientId', '==', user.studentId)
                .get();

            const toAdd = [];
            snap.docs.forEach(doc => {
                const d = doc.data();
                if (d.isRead) return;
                if (!PUSH_TYPES.has(d.type)) return;
                if (shownIds.has(doc.id)) return;

                const title = TYPE_TITLE[d.type] || '근로장학 알림';
                try {
                    new Notification('[근로장학] ' + title, {
                        body:              d.message || '',
                        icon:              '/favicon.ico',
                        tag:               doc.id,
                        requireInteraction: false
                    });
                } catch(e) {}
                toAdd.push(doc.id);
            });

            if (toAdd.length) {
                const arr = [...shownIds, ...toAdd];
                localStorage.setItem(SHOWN_KEY, JSON.stringify(arr.slice(-MAX_IDS)));
            }
        } catch(e) {}
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', run);
    } else {
        setTimeout(run, 0);
    }
})();
