// All deadlines are absolute local clock instants. A missed deadline only
// produces one outstanding prompt, including after sleep or quiet hours.
function Session(hour, later) {
    this.hour = hour;
    this.later = later;
    this.stop();
}
Session.prototype.stop = function () {
    this.due = 0;
    this.quiet = 0;     // -1 means muted until manually resumed
    this.pending = false;
};
Session.prototype.start = function (now) {
    this.stop();
    this.due = now + this.hour;
};
Session.prototype.saved = function (now) {
    if (this.due) this.due = now + this.hour;
    this.pending = false;
};
Session.prototype.snooze = function (now) {
    if (!this.pending) return;
    this.pending = false;
    this.due = now + this.later;
};
Session.prototype.mute = function (until) {
    if (!this.due) return;
    this.quiet = until;
    this.pending = false;
};
Session.prototype.check = function (now) {
    if (this.quiet > 0 && now >= this.quiet) this.quiet = 0;
    if (!this.due || this.quiet || now < this.due || this.pending) return false;
    this.pending = true;
    return true;
};
Session.prototype.nextEvent = function () {
    if (!this.due || this.pending || this.quiet === -1) return 0;
    return this.quiet || this.due;
};

function two(n) { return ('0' + n).slice(-2); }
function day(d) { return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
function clockTime(d) { return two(d.getHours()) + ':' + two(d.getMinutes()); }
function prettyTime(t) {
    var d = new Date(t);
    return (day(d) === day(new Date()) ? '' : day(d).slice(5) + ' ') + clockTime(d);
}
function sentence(s) {
    return s.replace(/[\x00-\x1f\x7f\u0085\u2028\u2029]+/g, ' ').trim();
}
function entry(t, s) {
    var d = new Date(t), clean = sentence(s);
    if (!clean) throw Error('请先写一句工作总结。');
    return day(d) + ' ' + clockTime(d) + ':' + two(d.getSeconds()) + '    ' + clean + '\n';
}
