/* pushNotif.js — 교직원 페이지 공통 푸시 알림 체커
   어느 교직원 페이지에 진입하든 미읽음 지원서를 확인해 브라우저 push 표시.
   이미 표시한 지원서는 localStorage(staff_shownPushIds)로 추적해 중복 방지.
*/
(function () {
    const SHOWN_KEY = 'staff_shownPushIds';
    const MAX_IDS   = 300;

    async function run() {
        if (!('Notification' in window) || Notification.permission !== 'granted') return;

        const staffEmail = sessionStorage.getItem('adminStaffEmail');
        if (!staffEmail) return;

        let shownIds;
        try { shownIds = new Set(JSON.parse(localStorage.getItem(SHOWN_KEY) || '[]')); } catch(e) { shownIds = new Set(); }

        try {
            const snap = await firebase.firestore()
                .collection('applications')
                .where('department', '==', staffEmail)
                .get();

            const toAdd = [];
            snap.docs.forEach(doc => {
                const d = doc.data();
                if (d.isDeleted) return;
                const isRead = Boolean(d.read ?? d.isRead ?? d.viewedAt);
                if (isRead) return;
                if (shownIds.has(doc.id)) return;

                const name  = d.studentName || d.applicantName || '학생';
                const title = d.announcementTitle || '공고';
                try {
                    new Notification('[새 지원서] 근로장학', {
                        body:              `"${title}"에 ${name}님이 지원했습니다.`,
                        icon:              '/favicon.ico',
                        tag:               'app_' + doc.id,
                        requireInteraction: true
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
