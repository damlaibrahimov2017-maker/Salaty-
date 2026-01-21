const prayerNames = { "Fajr": "الفجر", "Dhuhr": "الظهر", "Asr": "العصر", "Maghrib": "المغرب", "Isha": "العشاء" };
const imsakCols = ["Imsak", "Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
let prayerData = {};
let lastNotified = "";
let totalCount = 0;
let currentCount = 0;

function formatTime12(timeStr) {
    if (!timeStr) return "";
    let [hours, minutes] = timeStr.split(':');
    hours = parseInt(hours);
    const suffix = hours >= 12 ? "م" : "ص";
    hours = hours % 12 || 12;
    return `${hours}:${minutes} ${suffix}`;
}

function requestNotificationPermission() {
    if ("Notification" in window) Notification.requestPermission();
}

function showPrayerNotif(name) {
    const bar = document.getElementById('prayer-notification');
    bar.innerText = `حان الآن موعد صلاة ${name}`;
    bar.classList.add('show');
    setTimeout(() => bar.classList.remove('show'), 10000);
}

async function getPrayers(lat, lng) {
    const d = new Date();
    try {
        const url = `https://api.aladhan.com/v1/timings/${d.getDate()}-${d.getMonth()+1}-${d.getFullYear()}?latitude=${lat}&longitude=${lng}&method=4`;
        const res = await fetch(url);
        const json = await res.json();
        prayerData = json.data.timings;
        document.getElementById('hijri-date').innerText = `${json.data.date.hijri.day} ${json.data.date.hijri.month.ar} ${json.data.date.hijri.year} هـ`;
        document.getElementById('gregorian-date').innerText = json.data.date.gregorian.date;
        const list = document.getElementById('times-list');
        list.innerHTML = "";
        Object.entries(prayerNames).forEach(([key, val]) => {
            list.innerHTML += `<div><span>${val}</span><strong>${formatTime12(prayerData[key])}</strong></div>`;
        });
        startTimer();
        loadImsakia(lat, lng);
    } catch (e) { console.error("Error"); }
}

function startTimer() {
    setInterval(() => {
        const now = new Date();
        const currentClock = now.getHours().toString().padStart(2, '0') + ":" + now.getMinutes().toString().padStart(2, '0');
        for (let [key, name] of Object.entries(prayerNames)) {
            if (prayerData[key] === currentClock && lastNotified !== key) {
                document.getElementById('azan-audio').play().catch(()=>{});
                showPrayerNotif(name);
                lastNotified = key;
            }
        }
        let next = null;
        let minDiff = Infinity;
        for (let [key, name] of Object.entries(prayerNames)) {
            const [hours, minutes] = prayerData[key].split(':');
            const prayerTime = new Date();
            prayerTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
            if (prayerTime <= now) prayerTime.setDate(prayerTime.getDate() + 1);
            const diff = prayerTime - now;
            if (diff < minDiff) { minDiff = diff; next = { t: prayerTime, n: name }; }
        }
        if (next) {
            const h = Math.floor(minDiff / 3600000).toString().padStart(2, '0');
            const m = Math.floor((minDiff % 3600000) / 60000).toString().padStart(2, '0');
            const s = Math.floor((minDiff % 60000) / 1000).toString().padStart(2, '0');
            const timeString = `${h}:${m}:${s}`;
            document.getElementById('next-prayer-name').innerText = "باقي لـ صلاة " + next.n;
            document.getElementById('countdown').innerText = timeString;
            document.title = `${timeString} - ${next.n}`;
        }
    }, 1000);
}

async function loadImsakia(lat, lng) {
    const body = document.getElementById('imsakia-body');
    body.innerHTML = "";
    let ramadanDay = 1;
    let html = "";
    try {
        for (let m of [2, 3]) {
            const res = await fetch(`https://api.aladhan.com/v1/calendar/2026/${m}?latitude=${lat}&longitude=${lng}&method=4`);
            const data = await res.json();
            data.data.forEach(day => {
                const isRamadan = (m===2 && parseInt(day.date.gregorian.day)>=18) || (m===3 && ramadanDay <=30);
                if (isRamadan && ramadanDay <= 30) {
                    const gDate = `${day.date.gregorian.day}/${day.date.gregorian.month.number}`;
                    let row = `<tr><td>${ramadanDay}</td><td style="color:#16a085; font-weight:bold;">${gDate}</td>`;
                    imsakCols.forEach(c => row += `<td>${formatTime12(day.timings[c].split(' ')[0])}</td>`);
                    html += row + "</tr>";
                    ramadanDay++;
                }
            });
        }
        body.innerHTML = html;
    } catch(e) {}
}

const azkarData = {
    morning: [{t:"أصبحنا وأصبح الملك لله والحمد لله",c:1},{t:"آية الكرسي",c:1},{t:"بسم الله الذي لا يضر مع اسمه شيء",c:3},{t:"يا حي يا قيوم برحمتك أستغيث",c:1}],
    evening: [{t:"أمسينا وأمسى الملك لله والحمد لله",c:1},{t:"أعوذ بكلمات الله التامات من شر ما خلق",c:3},{t:"اللهم صل وسلم على نبينا محمد",c:10}],
    general: [{t:"سبحان الله وبحمده",c:100},{t:"أستغفر الله وأتوب إليه",c:100}]
};

function switchAzkar(type, btn) {
    const list = document.getElementById('azkar-list');
    list.innerHTML = "";
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    azkarData[type].forEach(z => {
        list.innerHTML += `<div class="zekr-card"><p class="amiri-font">${z.t}</p><small>التكرار: ${z.c}</small></div>`;
    });
}

function incrementCounter() {
    currentCount++; totalCount++;
    document.getElementById('counter').innerText = currentCount;
    document.getElementById('total-count').innerText = totalCount;
    if('vibrate' in navigator) navigator.vibrate(40);
}
function resetCounter() { currentCount = 0; document.getElementById('counter').innerText = 0; }

function showPage(id, el) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    el.classList.add('active');
}

function toggleTheme() {
    const b = document.body;
    b.setAttribute('data-theme', b.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
}

window.onload = () => {
    setTimeout(() => {
        document.getElementById('splash-screen').style.opacity = '0';
        setTimeout(() => document.getElementById('splash-screen').style.display='none', 800);
    }, 4000);
    switchAzkar('morning', document.querySelector('.tab-btn'));
    navigator.geolocation.getCurrentPosition(p => getPrayers(p.coords.latitude, p.coords.longitude));
};
