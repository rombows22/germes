'use strict';
// Маленький движок страницы: разметка с {{ местами }}, условиями и списками
class Base {
constructor() { this.props = {}; }
setState(s) { Object.assign(this.state, s); update(); }
}
const get = (path, scope) => path.trim().split('.').reduce((o, k) => o == null ? o : o[k], scope);
const safe = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function parse(src) {
const root = { kids: [] }, stack = [root], re = /<(sc-if|sc-for)\s([^>]*)>|<\/(sc-if|sc-for)>/g;
let at = 0, m;
while ((m = re.exec(src))) {
stack[stack.length - 1].kids.push(src.slice(at, m.index)); at = re.lastIndex;
if (m[1]) {
const a = (n) => (new RegExp('(?:^|\\s)' + n + '="\\{*\\s*([^"}]*?)\\s*\\}*"').exec(m[2]) || [])[1];
const n = { type: m[1], key: a(m[1] === 'sc-if' ? 'value' : 'list'), as: a('as'), kids: [] };
stack[stack.length - 1].kids.push(n); stack.push(n);
} else stack.pop();
}
root.kids.push(src.slice(at));
return root;
}
function html(node, scope, on) {
return node.kids.map((k) => {
if (typeof k === 'string') return k
.replace(/onClick="\{\{([^}]*)\}\}"/g, (_, p) => 'data-on="' + (on.push(get(p, scope)) - 1) + '"')
.replace(/\{\{([^}]*)\}\}/g, (_, p) => safe(get(p, scope)));
if (k.type === 'sc-if') return get(k.key, scope) ? '<!--' + k.key + '-->' + html(k, scope, on) : '';
return get(k.key, scope).map((x) => html(k, { ...scope, [k.as]: x }, on)).join('');
}).join('');
}
class Component extends Base {
constructor(props) { super(props); this.state = { net: 'ig', mode: 'draft', when: '', app: 'stat', taken: false }; }
setRoot = (el) => { this.el = el; };
componentDidMount() {
const el = this.el;
if (!el) return;
this.rm = matchMedia('(prefers-reduced-motion: reduce)');
this.items = Array.from(el.querySelectorAll('[data-m]')).map((g) => {
const a = g.dataset.m.split(',');
return { g, kind: a[0], v: a.slice(1).map(Number), box: g.ownerSVGElement, s: 0, sv: 0 };
});
this.fans = this.items.filter((i) => i.kind === 'fan');
this.items = this.items.filter((i) => i.kind !== 'fan');
this.fans.forEach((i, n) => { i.n = n; i.x = 0; });
// Перья на фоне качаются, когда рядом проходит курсор
this.sways = Array.from(el.querySelectorAll('[data-f]')).map((g) => ({ g, a: 0, v: 0 }));
// Блоки, из которых собирается страница
this.parts = Array.from(el.querySelectorAll('[data-a]')).map((g) => {
const a = g.dataset.a.split(','), d = a[0] === 'draw', k = Array.from(g.parentElement.children).filter((c) => c.dataset && c.dataset.a !== undefined).indexOf(g);
return { g, d, x: d ? 0 : +a[0], y: d ? 0 : +a[1], r: d ? 0 : +a[2], wait: (+a[4] || 0) + k * (+a[3] || 70), p: 0, w: 0, on: false };
});
this.hot = -1;
this.onOver = (e) => {
const g = e.target.closest && e.target.closest('[data-m^="fan"]');
const n = g ? this.fans.findIndex((i) => i.g === g) : -1;
if (n !== this.hot) { this.hot = n; this.wake(); }
};
this.onMove = (e) => {
const b = e.target.closest && e.target.closest('.hb');
if (b) { const q = b.getBoundingClientRect(); b.style.setProperty('--x', (e.clientX - q.left).toFixed(0) + 'px'); b.style.setProperty('--y', (e.clientY - q.top).toFixed(0) + 'px'); }
if (this.rm.matches || !e.movementX && !e.movementY) return;
for (const i of this.sways) {
const q = i.g.getBoundingClientRect();
if (e.clientX > q.left - 20 && e.clientX < q.right + 20 && e.clientY > q.top - 20 && e.clientY < q.bottom + 20) { i.v += Math.max(-2.4, Math.min(2.4, (e.movementY + e.movementX * .4) * .16)); this.wake(); }
}
};
el.addEventListener('pointerover', this.onOver);
el.addEventListener('pointerleave', this.onOver);
el.addEventListener('pointermove', this.onMove);
this.fold = 0;
this.onScroll = () => this.wake();
this.onSize = () => { this.measure(); this.wake(); };
this.onStop = () => { this.jump = null; };
this.onLink = (e) => {
const t = e.target;
if (!t.closest || e.metaKey || e.ctrlKey) return;
const n = this.fans.findIndex((i) => i.g.contains(t));
if (n >= 0) { this.setState({ net: ['tt', 'tg', 'ig', 'fb', 'th', 'yt'][n], mode: 'draft' }); this.go('demo', this.fans[n].g); return; }
const a = t.closest('a[href^="#"]');
if (a && this.go(a.getAttribute('href').slice(1), a)) { e.preventDefault(); e.stopPropagation(); }
};
el.addEventListener('click', this.onLink, true);
document.addEventListener('scroll', this.onScroll, { capture: true, passive: true });
for (const t of ['wheel', 'touchstart', 'keydown']) addEventListener(t, this.onStop, { passive: true });
addEventListener('resize', this.onSize);
this.rm.addEventListener('change', this.onSize);
this.ro = new ResizeObserver(this.onSize);
this.ro.observe(el);
this.measure();
if (this.live) this.fold = 1;
this.paint(0);
this.wake();
}
componentWillUnmount() {
cancelAnimationFrame(this.raf);
if (this.ro) this.ro.disconnect();
if (this.el) { this.el.removeEventListener('click', this.onLink, true); this.el.removeEventListener('pointerover', this.onOver); this.el.removeEventListener('pointerleave', this.onOver); this.el.removeEventListener('pointermove', this.onMove); }
document.removeEventListener('scroll', this.onScroll, { capture: true });
for (const t of ['wheel', 'touchstart', 'keydown']) removeEventListener(t, this.onStop);
removeEventListener('resize', this.onSize);
if (this.rm) this.rm.removeEventListener('change', this.onSize);
}
// Кто прокручивает страницу: сам документ или блок вокруг неё
findBox() {
for (let n = this.el.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
if (n.scrollHeight > n.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n;
}
return document.scrollingElement || document.documentElement;
}
measure() {
const b = this.box = this.findBox();
const top = b === document.scrollingElement ? 0 : b.getBoundingClientRect().top;
this.vh = b.clientHeight;
this.max = b.scrollHeight - b.clientHeight;
this.live = this.max > 40 && !this.rm.matches;
this.zero = top;
for (const i of this.items) { const r = i.box.getBoundingClientRect(); i.top = r.top - top + b.scrollTop; i.h = r.height; }
const w = this.el.clientWidth;
this.k = Math.max(.35, Math.min(1, w / 1000));
for (const i of this.parts) { let n = i.d ? i.g.parentElement : i.g, t = 0; while (n && n !== this.el) { t += n.offsetTop; n = n.offsetParent; } i.top = t + this.el.getBoundingClientRect().top - top + b.scrollTop; }
if (this.y === undefined) this.y = b.scrollTop;
}
wake() { if (!this.raf) this.raf = requestAnimationFrame(this.frame); }
frame = (now) => {
this.raf = 0;
const dt = Math.min(50, now - (this.last || now - 16)); this.last = now;
const j = this.jump;
if (j && this.live) {
if (!j.t0) j.t0 = now;
const p = Math.min(1, (now - j.t0) / j.ms), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(2 - 2 * p, 3) / 2;
this.box.scrollTop = j.from + (j.to - j.from) * e;
this.fly(j, p, e);
if (p === 1) this.jump = null;
} else if (this.flying) this.fly(null);
const goal = this.box.scrollTop, k = 1 - Math.pow(.86, dt / 16.7);
this.y += (goal - this.y) * k;
if (Math.abs(goal - this.y) < .3) this.y = goal;
this.fold = this.live && this.fold > .004 ? this.fold * Math.pow(.93, dt / 16.7) : 0;
const busy = this.paint(dt);
if (this.live && this.jump || this.y !== goal || this.fold || busy) this.wake(); else this.last = 0;
};
paint(dt) {
const { y, vh, max, live } = this, cl = (x, a, b) => Math.max(a, Math.min(b, x)), f = Math.min(3, dt / 16.7);
let busy = false;
// крыло: сворачивается при прокрутке, раскрывается под курсором
const q = live ? Math.max(this.fold, cl(y / (vh * .9), 0, 1)) : 0;
for (const i of this.fans) {
const d = this.hot < 0 ? 0 : i.n - this.hot, a = d ? Math.sign(d) * 11 / Math.abs(d) : 0, x = this.hot === i.n ? 1 : 0;
i.sv = (i.sv + (a - i.s) * .16 * f) * Math.pow(.74, f); i.s += i.sv * f;
i.x += (x - i.x) * (1 - Math.pow(.82, f));
if (Math.abs(a - i.s) + Math.abs(i.sv) + Math.abs(x - i.x) > .01) busy = true; else { i.s = a; i.x = x; i.sv = 0; }
i.g.style.transform = q || i.s || i.x ? 'rotate(' + (i.v[0] * q + i.s).toFixed(2) + 'deg) translate(' + (i.x * 24).toFixed(1) + 'px,0) scale(' + (1 + i.x * .07).toFixed(3) + ')' : '';
}
for (const i of this.sways) {
if (!i.a && !i.v) continue;
i.v = (i.v - i.a * .045 * f) * Math.pow(.95, f); i.a = cl(i.a + i.v * f, -24, 24);
if (Math.abs(i.a) + Math.abs(i.v) < .03) { i.a = i.v = 0; } else busy = true;
i.g.style.transform = i.a ? 'rotate(' + i.a.toFixed(2) + 'deg)' : '';
}
for (const i of this.parts) {
const on = !live || i.top < y + vh * (this.k < .7 ? .96 : .88) || y > max - 4;
if (on) i.on = true; else if (i.top > y + vh * 1.04) { i.on = false; i.p = i.w = 0; }
if (!live) i.p = 1;
else if (i.on && i.p < 1) { if (i.w < i.wait) i.w += this.k < .7 ? dt * 1.6 : dt; else i.p = Math.min(1, i.p + dt / 780); if (i.p < 1) busy = true; }
if (i.shown === i.p) continue;
i.shown = i.p;
const st = i.g.style, p = i.p;
if (i.d) { st.clipPath = p === 1 ? '' : 'inset(0 ' + (100 - p * 100).toFixed(1) + '% 0 0)'; continue; }
if (p === 1) { st.transform = st.opacity = ''; continue; }
const u = p - 1, o = 1 + 2.4 * u * u * u + 1.4 * u * u, z = (1 - o) * this.k;
st.opacity = Math.min(1, p * 2.4).toFixed(2);
st.transform = 'translate(' + (i.x * z).toFixed(1) + 'px,' + (i.y * (1 - o)).toFixed(1) + 'px) rotate(' + (i.r * (1 - o)).toFixed(2) + 'deg)';
}
for (const { g, kind, v, top, h } of this.items) {
if (!live) { g.style.transform = g.style.opacity = ''; continue; }
if (!h || top > y + vh * 1.6 || top + h < y - vh * .6) continue;
if (kind === 'par') {
const t = cl((y + vh / 2 - top - h / 2) / (vh / 2 + h / 2), -1, 1);
g.style.transform = 'translate(' + (v[0] * t).toFixed(1) + 'px,' + (v[1] * t).toFixed(1) + 'px)' + (v[2] ? ' rotate(' + (v[2] * t).toFixed(2) + 'deg)' : '');
} else {
const from = kind === 'from', end = (max + vh - top) / vh, b = Math.min(from ? v[3] : v[1], end), a = Math.min(from ? v[2] : v[0], b - .08);
const p = cl(((y + vh - top) / vh - a) / (b - a), 0, 1);
if (from) { const q = Math.pow(1 - p, 2); g.style.transform = 'translate(' + (v[0] * q).toFixed(1) + 'px,' + (v[1] * q).toFixed(1) + 'px)'; }
else g.style.opacity = p.toFixed(2);
}
}
return busy;
}
// Плавный перелёт к разделу. false – пусть сработает обычная ссылка
go(id, a) {
const to = this.el.querySelector('[id="' + id + '"]');
if (!to) return false;
this.measure();
if (!this.live) return false;
const r0 = this.el.getBoundingClientRect(), ra = a.getBoundingClientRect(), from = this.box.scrollTop;
const y = id === 'top' ? 0 : Math.max(0, Math.min(this.max, to.getBoundingClientRect().top - this.zero + from));
const rh = (to.querySelector('h1,h2') || to).getBoundingClientRect();
this.jump = { from, to: y, ms: Math.max(1000, Math.min(2000, 800 + Math.abs(y - from) * .28)),
x0: ra.left - r0.left + ra.width / 2, y0: ra.top - r0.top, x1: Math.min(r0.width - 110, rh.left - r0.left + Math.min(rh.width, 520) + 60), y1: rh.top - r0.top + 10, w: r0.width };
to.setAttribute('tabindex', '-1'); to.style.outline = 'none'; to.focus({ preventScroll: true });
this.wake();
return true;
}
// Оранжевое перо летит от кнопки к разделу вместе с прокруткой
fly(j, p, e) {
const f = this.el.querySelector('[data-fly]');
this.flying = !!j && p < 1;
if (!f) return;
if (!this.flying) { f.style.opacity = 0; return; }
const sway = Math.sin(p * Math.PI * 2) * Math.min(220, j.w * .18), x = j.x0 + (j.x1 - j.x0) * e + sway, y = j.y0 + (j.y1 - j.y0) * e;
f.style.opacity = Math.min(1, p / .12, (1 - p) / .22);
f.style.transform = 'translate(' + (x - 75).toFixed(1) + 'px,' + (y - 20).toFixed(1) + 'px) rotate(' + (Math.cos(p * Math.PI * 2) * 26 - 8).toFixed(1) + 'deg)';
}
renderVals() {
const all = [
{ id: 'ig', name: 'Instagram', hint: 'Подпись к фото и хештеги',
text: 'Кофе, который пахнет ягодами. И нет, сироп мы не добавляли.\n\nНовая Эфиопия уже завтра. До воскресенья капучино на ней по цене обычного.\n\n#кофеастана #кофейняастана #эфиопия' },
{ id: 'tg', name: 'Telegram', hint: 'Своим, коротко и по делу',
text: 'С завтрашнего дня у нас новое зерно, Эфиопия.\n\nПо вкусу ягодное, без горечи. До воскресенья капучино на нём стоит как обычный.\n\nЗаходите пробовать.' },
{ id: 'fb', name: 'Facebook', hint: 'Чуть подробнее, для тех, кто читает',
text: 'Долго выбирали новое зерно и остановились на Эфиопии. Оно ягодное и совсем не горчит, поэтому понравится и тем, кто обычно просит кофе помягче.\n\nС завтрашнего дня и до воскресенья капучино на нём стоит как обычный.' },
{ id: 'th', name: 'Threads', hint: 'Разговорно, с вопросом к людям',
text: 'Привезли кофе, который на вкус как ягоды. Половина команды в восторге, вторая говорит «верните обычный».\n\nА вы за кислинку или за классику?' },
{ id: 'yt', name: 'YouTube', hint: 'Название и описание к видео. С одним фото YouTube Гермес пропустит',
text: 'Кофе со вкусом ягод без сиропа\n\nНовая Эфиопия с завтрашнего дня. До воскресенья капучино на ней по цене обычного.' },
{ id: 'tt', name: 'TikTok', hint: 'Подпись к ролику и хештеги',
text: 'Угадайте, есть ли тут сироп. Не угадали: ягоды даёт само зерно.\n\nНовая Эфиопия с завтрашнего дня.\n\n#кофе #астана #бариста' }
];
const mode = this.state.mode;
const cur = all.find((n) => n.id === this.state.net);
return {
root: this.setRoot,
nets: all.map((n) => { const on = n.id === cur.id; return { fly: '260,-70,16,90,150', name: n.name, on, bg: on ? '#12224D' : '#D9EAFB', ink: on ? '#FFFFFF' : '#12224D', pick: () => this.setState({ net: n.id }) }; }),
post: cur.text, hint: cur.hint,
screens: [
{ id: 'plan', short: 'План', name: 'План', about: 'Календарь постов. Нужно другое время – перетащите пост пальцем.' },
{ id: 'new', short: 'Новый', name: 'Новый пост', about: 'Наговорите мысль, добавьте фото или видео. Тексты под каждую соцсеть напишет бот.' },
{ id: 'stat', short: 'Цифры', name: 'Статистика', about: 'Просмотры, лайки и комментарии по всем соцсетям рядом с прошлой неделей.' },
{ id: 'tips', short: 'Советы', name: 'Советы', about: 'Во сколько ставить посты и о чём писать чаще. Появляются после десяти вышедших постов.' }
].map((x) => { const on = this.state.app === x.id; return { ...x, on, fly: '-190,50,-4,110,260', bg: on ? '#FFFFFF' : 'transparent', tab: on ? '#D9EAFB' : '#FFFFFF', pick: () => this.setState({ app: x.id }), open: (e) => { this.setState({ app: x.id }); if (this.el.clientWidth < 760) this.go('phone', e.currentTarget); } }; }),
onPlan: this.state.app === 'plan', onNew: this.state.app === 'new', onStat: this.state.app === 'stat', onTips: this.state.app === 'tips',
free: !this.state.taken, taken: this.state.taken,
take: () => this.setState({ app: 'plan', taken: true }), showPlan: () => this.setState({ app: 'plan' }),
make: (e) => { this.go('demo', e.currentTarget); },
isDraft: mode === 'draft' || mode === 'choose', isChoosing: mode === 'choose', isDone: mode === 'sent' || mode === 'planned',
planBg: mode === 'choose' ? '#12224D' : '#D9EAFB', planInk: mode === 'choose' ? '#FFFFFF' : '#12224D',
status: { draft: 'Можно выложить сразу или запланировать. Вы один раз утверждаете текст со всеми правками, а в назначенное время Гермес опубликует его сам, без вас. Пока вы не утвердили, ничего не выйдет.', choose: 'Выберите время. В боте можно поставить любой день и час, пост выйдет сам.', sent: 'Готово. Гермес разнёс посты по соцсетям.', planned: 'Утверждено. Пост выйдет сам ' + this.state.when + ', от вас больше ничего не нужно.' }[mode],
slots: ['сегодня в 19:00', 'завтра в 10:00', 'завтра в 13:00'].map((w) => ({ label: w[0].toUpperCase() + w.slice(1), pick: () => this.setState({ mode: 'planned', when: w }) })),
send: () => this.setState({ mode: 'sent' }),
plan: () => this.setState({ mode: mode === 'choose' ? 'draft' : 'choose' }),
reset: () => this.setState({ mode: 'draft' })
};
}
}
const view = parse(document.getElementById('view').innerHTML), page = document.getElementById('page');
const app = new Component({});
let on = [], old = draw();
function draw() { on = []; const t = document.createElement('div'); t.innerHTML = html(view, app.renderVals(), on); return t; }
const mark = (n) => Array.from(n.childNodes, (c) => c.nodeName + (c.nodeType === 8 ? c.data : '')).join();
// Меняем на странице только то, что изменилось
function patch(live, was, now) {
if (was.nodeType === 3 || was.nodeType === 8) { if (was.data !== now.data) live.data = now.data; return; }
for (const a of now.attributes) if (was.getAttribute(a.name) !== a.value) live.setAttribute(a.name, a.value);
if (mark(was) !== mark(now)) { live.replaceChildren(...Array.from(now.cloneNode(true).childNodes)); return; }
for (let i = 0; i < now.childNodes.length; i++) patch(live.childNodes[i], was.childNodes[i], now.childNodes[i]);
}
function update() { const now = draw(); patch(page, old, now); old = now; }
page.innerHTML = old.innerHTML;
page.addEventListener('click', (e) => { const b = e.target.closest('[data-on]'); if (b) on[b.dataset.on]({ currentTarget: b, target: e.target }); });
app.setRoot(page.firstElementChild);
app.componentDidMount();
// Заявка: имя, телефон, почта, о бизнесе
{
const box = document.getElementById('lead'), form = box.querySelector('form'), err = box.querySelector('.err'), go = box.querySelector('.go'), done = box.querySelector('.done');
const URL_ = 'https://script.google.com/macros/s/AKfycbzcw-JJ_viogvZYQ1OE-iGTpC1budfTazB4RSyTDxdh1_4PcQIY8gMiDbT9Jo9mT1s/exec';
page.addEventListener('click', (e) => { if (e.target.closest('[data-lead]')) { done.hidden = true; form.hidden = false; err.textContent = ''; box.showModal(); form.elements.name.focus(); } });
box.querySelector('.x').addEventListener('click', () => box.close());
box.addEventListener('click', (e) => { if (e.target === box && (e.offsetX < 0 || e.offsetY < 0 || e.offsetX > box.offsetWidth || e.offsetY > box.offsetHeight)) box.close(); });
form.addEventListener('submit', async (e) => {
e.preventDefault();
const f = form.elements, say = (t, el) => { err.textContent = t; if (el) el.focus(); };
if (!f.name.value.trim()) return say('Напишите, как к вам обращаться', f.name);
if (f.phone.value.replace(/\D/g, '').length < 10) return say('Проверьте номер телефона', f.phone);
if (f.mail.value && !f.mail.checkValidity()) return say('Проверьте почту', f.mail);
if (!f.ok.checked) return say('Поставьте галочку, без согласия принять заявку нельзя', f.ok);
say(''); go.disabled = true; go.textContent = 'Отправляю';
try {
const r = await fetch(URL_, { method: 'POST', body: JSON.stringify({ lead: 1, name: f.name.value, phone: f.phone.value, mail: f.mail.value, about: f.about.value, site: f.site.value, ok: true }) });
const o = await r.json();
if (!o.ok) say(o.error || 'Не получилось отправить');
else { form.reset(); form.hidden = true; done.hidden = false; done.querySelector('h2').focus(); }
} catch (x) { say('Заявка не ушла. Проверьте интернет или напишите нам в Telegram'); }
go.disabled = false; go.textContent = 'Отправить';
});
}
