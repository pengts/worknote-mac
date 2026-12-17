function run(args) {
    var count = 0, H = 3600000, t = new Date(2026, 11, 17, 9, 5, 3).getTime();
    function check(test, why) {
        if (!test) throw Error('失败：' + why);
        count++;
    }
    var s = new Session(H, 600000);
    check(!s.check(t) && !s.nextEvent(), 'idle');
    s.start(t);
    check(s.nextEvent() === t + H && !s.check(t + H - 1), 'one full hour');
    check(s.check(t + H) && !s.check(t + 2 * H) && !s.nextEvent(), 'one outstanding reminder');
    s.snooze(t + H);
    check(!s.check(t + H + 599999) && s.check(t + H + 600000), 'snooze');
    s.saved(t + H + 700000);
    check(!s.pending && s.nextEvent() === t + 2 * H + 700000, 'saved');
    s.start(t);
    s.saved(t + 1000);
    check(!s.check(t + H) && s.check(t + H + 1000), 'early archive');
    s.mute(t + H * 3);
    check(!s.pending && !s.check(t + 2 * H) && s.nextEvent() === t + H * 3, 'DND');
    check(s.check(t + 3 * H) && !s.check(t + 4 * H), 'recover only once');
    s.mute(-1);
    check(!s.nextEvent() && !s.check(t + 1000 * H), 'indefinite DND');
    s.saved(t + 1000 * H);
    check(s.quiet === -1 && !s.pending, 'saving in DND');
    s.mute(0);
    check(!s.check(t + 1000 * H) && s.check(t + 1001 * H), 'resume after manual save');
    s.stop();
    check(!s.check(t + 1003 * H) && !s.quiet && !s.pending, 'stop');
    s.start(t);
    s.mute(t + 2000);
    check(!s.check(t + 2000) && s.nextEvent() === t + H, 'short DND keeps deadline');
    check(s.check(t + H * 15) && !s.check(t + H * 15 + 1), 'wake from sleep');
    var j = new Journal(args[0]);
    function read() {
        return $.NSString.stringWithContentsOfFileEncodingError(j.path, $.NSUTF8StringEncoding, Ref()).js;
    }
    j.ensure();
    check(read() === '', 'create file');
    j.append(t, '   写好了测试\n\t并通过  ✅   ');
    var first = '2026-12-17 09:05:03    写好了测试 并通过  ✅\n';
    check(read() === first, 'UTF-8 and local time');
    new Journal(args[0]).append(t + H, '第二条');
    check(read() === first + '2026-12-17 10:05:03    第二条\n', 'append to persistent file');
    var prev = read();
    var rejected = false;
    try { j.append(t, ' \t\n '); } catch (_) { rejected = true; }
    check(rejected && read() === prev, 'reject empty');
    $('已有的笔记').writeToFileAtomicallyEncodingError(j.path, true, 4, Ref());
    j.append(t, '新笔记');
    check(read() === '已有的笔记\n2026-12-17 09:05:03    新笔记\n', 'no newline at end');
    var failed = false;
    try { new Journal(j.path).append(t, '不可写'); } catch (_) { failed = true; }
    check(failed, 'report write errors');
    return '通过 ' + count + ' 项测试';
}
