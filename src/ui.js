ObjC.import('AppKit');

var app, owner, statusItem, timer, timerAt = 0, menu, quietMenu, journal;
var welcome, editor, input, hint, saveButton, laterButton, quietButton;
var message = '', messageUntil = 0, ready = false, busy = false;
var session = new Session(config.hour, config.later);
var name = config.name;
var quitTitle = '退出' + name;

function symbol(systemName, description) {
    return $.NSImage.imageWithSystemSymbolNameAccessibilityDescription(systemName, description);
}

function action(fn) {
    return {types: ['void', ['id']], implementation: function (sender) {
        try { fn(sender); }
        catch (e) { showError(e); }
    }};
}
function registerActions() {
    ObjC.registerSubclass({
        name: 'WorkNoteController',
        superclass: 'NSObject',
        methods: {
            'startWork:': action(startWork),
            'stopWork:': action(stopWork),
            'writeNote:': action(function () { showEditor(true); }),
            'saveNote:': action(saveNote),
            'postpone:': action(dismissEditor),
            'closeWelcome:': action(function () { welcome.orderOut(null); }),
            'chooseQuiet:': action(function (sender) { changeQuiet(Number(sender.tag)); }),
            'quietMenu:': action(function () {
                quietMenu.popUpMenuPositioningItemAtLocationInView(null, $.NSMakePoint(0, -4), quietButton);
            }),
            'openFile:': action(openFile),
            'revealFile:': action(function () {
                journal.ensure();
                $.NSWorkspace.sharedWorkspace.activateFileViewerSelectingURLs([$.NSURL.fileURLWithPath(journal.path)]);
            }),
            'terminateWorkNote:': action(function () {
                if (session.due && stopWork() === false) return;
                app.terminate(null);
            }),
            'checkClock:': action(function () { tick(); }),
            'wakeUp:': action(function () { timerAt = 0; tick(); }),
            'windowWillClose:': action(function () {
                if (session.pending) session.snooze(Date.now());
                refresh();
            })
        }
    });
    owner = $.WorkNoteController.alloc.init;
}

function showError(e) {
    var a = $.NSAlert.alloc.init;
    a.messageText = name;
    a.informativeText = e.message || String(e);
    a.addButtonWithTitle('知道了');
    app.activateIgnoringOtherApps(true);
    a.runModal;
}

// Status menu and editor use the same commands and timing state.
function addItem(parent, title, selector, icon, tag) {
    var m = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent(title, selector || null, '');
    if (selector) m.target = owner;
    m.enabled = !!selector;
    if (icon) m.image = symbol(icon, title);
    if (tag !== undefined) m.tag = tag;
    parent.addItem(m);
    return m;
}
function separator(parent) { parent.addItem($.NSMenuItem.separatorItem); }
function makeQuietMenu() {
    var q = $.NSMenu.alloc.initWithTitle('勿扰');
    q.autoenablesItems = false;
    if (session.quiet) {
        addItem(q, '关闭勿扰', 'chooseQuiet:', 'bell', 0);
        separator(q);
    }
    addItem(q, '30 分钟', 'chooseQuiet:', null, 30);
    addItem(q, '1 小时', 'chooseQuiet:', null, 60);
    addItem(q, '2 小时', 'chooseQuiet:', null, 120);
    separator(q);
    addItem(q, '直到手动恢复', 'chooseQuiet:', null, -1);
    return q;
}
function infoText() {
    if (!session.due) return '开始后每小时提醒一次';
    if (session.quiet === -1) return '勿扰中，手动恢复提醒';
    if (session.quiet) return '勿扰至 ' + prettyTime(session.quiet);
    if (session.pending) return '现在可以记下这段时间的进展';
    return '下次提醒  ' + prettyTime(session.due);
}
function refreshMenu() {
    var icon = 'square.and.pencil', label = '工作';
    if (session.quiet) { icon = 'moon.fill'; label = '勿扰'; }
    else if (session.pending) { icon = 'pencil.circle.fill'; label = '待记录'; }
    else if (session.due) { icon = 'timer'; label = '工作中'; }
    if (message && Date.now() < messageUntil) { icon = 'checkmark.circle.fill'; label = message; }
    statusItem.button.image = symbol(icon, name);
    statusItem.button.imagePosition = $.NSImageLeft;
    statusItem.button.title = ' ' + label;
    statusItem.button.toolTip = name + ' · ' + infoText();
    var m = $.NSMenu.alloc.initWithTitle(name);
    m.autoenablesItems = false;
    addItem(m, infoText());
    separator(m);
    if (!session.due) {
        addItem(m, '开始工作', 'startWork:', 'play.fill');
    } else {
        addItem(m, session.pending ? '写下总结…' : '提前存档…', 'writeNote:', 'square.and.pencil');
        if (session.pending) addItem(m, '10 分钟后提醒', 'postpone:', 'clock');
        if (session.quiet) addItem(m, '关闭勿扰', 'chooseQuiet:', 'bell', 0);
        var muteItem = addItem(m, session.quiet ? '调整勿扰时长' : '勿扰', null, 'moon');
        muteItem.enabled = true;
        muteItem.submenu = makeQuietMenu();
        addItem(m, '结束工作', 'stopWork:', 'stop.fill');
    }
    separator(m);
    addItem(m, '打开记录文件', 'openFile:', 'doc.text');
    addItem(m, '在访达中显示', 'revealFile:', 'folder');
    separator(m);
    addItem(m, quitTitle, 'terminateWorkNote:', 'power');
    menu = m;
    statusItem.menu = menu;
    quietMenu = makeQuietMenu();
}

function panel(w, h, title) {
    var p = $.NSPanel.alloc.initWithContentRectStyleMaskBackingDefer(
        $.NSMakeRect(0, 0, w, h),
        Number($.NSWindowStyleMaskTitled) | Number($.NSWindowStyleMaskClosable),
        $.NSBackingStoreBuffered, false);
    p.title = title;
    p.releasedWhenClosed = false;
    p.hidesOnDeactivate = false;
    p.movableByWindowBackground = true;
    p.level = $.NSFloatingWindowLevel;
    p.collectionBehavior = Number($.NSWindowCollectionBehaviorCanJoinAllSpaces) |
        Number($.NSWindowCollectionBehaviorFullScreenAuxiliary);
    p.center;
    return p;
}
function label(p, text, x, y, w, h, size, strong) {
    var v = $.NSTextField.labelWithString(text);
    v.frame = $.NSMakeRect(x, y, w, h);
    v.font = $.NSFont.systemFontOfSizeWeight(size,
        strong ? $.NSFontWeightSemibold : $.NSFontWeightRegular);
    v.textColor = strong ? $.NSColor.labelColor : $.NSColor.secondaryLabelColor;
    p.contentView.addSubview(v);
    return v;
}
function button(p, title, sel, x, y, w, key) {
    var b = $.NSButton.buttonWithTitleTargetAction(title, owner, sel);
    b.bezelStyle = $.NSBezelStyleRounded;
    b.frame = $.NSMakeRect(x, y, w, 34);
    if (key) { b.keyEquivalent = key; b.keyEquivalentModifierMask = 0; }
    p.contentView.addSubview(b);
    if (key === '\r') p.defaultButtonCell = b.cell;
    return b;
}
function makeWelcome() {
    var p = panel(426, 173, name);
    var image = $.NSImageView.alloc.initWithFrame($.NSMakeRect(23, 95, 44, 44));
    image.image = symbol('clock.badge.checkmark', '每小时提醒');
    image.imageScaling = $.NSImageScaleProportionallyUpOrDown;
    image.contentTintColor = $.NSColor.controlAccentColor;
    p.contentView.addSubview(image);
    label(p, '每小时，记一句工作进展', 80, 113, 335, 28, 19, true);
    label(p, '点菜单栏的「工作中」，可以提前存档、开启勿扰或结束工作。', 22, 65, 390, 22, 13, false);
    label(p, '记录仅保存在这台 Mac 上', 80, 90, 315, 21, 13, false);
    button(p, '打开记录文件', 'openFile:', 22, 15, 114);
    button(p, '稍后', 'closeWelcome:', 221, 15, 70, '\u001b');
    button(p, '开始工作', 'startWork:', 301, 15, 103, '\r');
    return p;
}
function makeEditor() {
    var p = panel(478, 196, name);
    p.delegate = owner;
    label(p, '这段时间做了什么？', 22, 146, 265, 30, 20, true);
    hint = label(p, '', 22, 119, 438, 23, 13, false);
    input = $.NSTextField.alloc.initWithFrame($.NSMakeRect(21, 72, 436, 35));
    input.font = $.NSFont.systemFontOfSize(16);
    input.placeholderString = '用一句话写下工作进展';
    input.bezelStyle = $.NSTextFieldRoundedBezel;
    input.usesSingleLineMode = true;
    input.cell.scrollable = true;
    input.target = owner;
    input.action = 'saveNote:';
    input.sendsActionOnEndEditing = false;
    p.contentView.addSubview(input);
    quietButton = button(p, '勿扰 ▾', 'quietMenu:', 22, 17, 82);
    button(p, '结束工作', 'stopWork:', 114, 17, 88);
    laterButton = button(p, '取消', 'postpone:', 249, 17, 99, '\u001b');
    saveButton = button(p, '提前存档', 'saveNote:', 358, 17, 98, '\r');
    return p;
}
function updateEditor() {
    if (!editor) return;
    hint.textColor = $.NSColor.secondaryLabelColor;
    hint.stringValue = session.pending ? '写一句工作总结，存档 1 小时后再提醒你。' :
        infoText() + (session.quiet ? '，仍可手动存档。' : '，存档后重新计时。');
    laterButton.title = session.pending ? '10 分钟后' : '取消';
    saveButton.title = session.pending ? '存档' : '提前存档';
    quietButton.title = session.quiet ? '勿扰中 ▾' : '勿扰 ▾';
}
function bringForward(p) {
    app.activateIgnoringOtherApps(true);
    p.makeKeyAndOrderFront(null);
}
function showEditor(focus) {
    if (!session.due) return;
    updateEditor();
    if (focus) {
        bringForward(editor);
        editor.makeFirstResponder(input);
    } else if (!editor.visible) {
        // Allow the user to finish typing in their current app.
        editor.orderFrontRegardless;
    }
}
function dismissEditor() {
    editor.orderOut(null);
    session.snooze(Date.now());
    refresh();
}
function startWork() {
    if (session.due) return;
    journal.ensure();
    welcome.orderOut(null);
    session.start(Date.now());
    refresh();
}
function stopWork() {
    if (sentence(input.stringValue.js)) {
        var a = $.NSAlert.alloc.init;
        a.messageText = '结束工作前，保存这条总结吗？';
        a.addButtonWithTitle('存档并结束');
        a.addButtonWithTitle('取消');
        a.addButtonWithTitle('不存档');
        app.activateIgnoringOtherApps(true);
        var choice = Number(a.runModal);
        if (choice === 1001) return false;
        if (choice === 1000) journal.append(Date.now(), input.stringValue.js);
    }
    input.stringValue = '';
    editor.orderOut(null);
    session.stop();
    messageUntil = 0;
    refresh();
}
function changeQuiet(minutes) {
    if (!session.due) return;
    if (minutes > 0) session.mute(Date.now() + minutes * config.hour / 60);
    else session.mute(minutes);
    if (minutes) editor.orderOut(null);
    messageUntil = 0;
    tick(true);
}
function saveNote() {
    if (busy || !session.due || !editor.visible) return;
    var summary = sentence(input.stringValue.js);
    if (!summary) {
        hint.textColor = $.NSColor.systemRedColor;
        hint.stringValue = '请先写一句工作总结。';
        editor.makeFirstResponder(input);
        return;
    }
    busy = true;
    try {
        var now = Date.now();
        journal.append(now, summary);
        session.saved(now);
        input.stringValue = '';
        editor.orderOut(null);
        message = '已存档';
        messageUntil = now + 2000;
        refresh();
    } finally { busy = false; }
}
function openFile() {
    journal.ensure();
    if (!$.NSWorkspace.sharedWorkspace.openURL($.NSURL.fileURLWithPath(journal.path))) {
        throw Error('无法打开文件，请到访达查看 ' + journal.path);
    }
    if (!session.due) welcome.orderOut(null);
}

function schedule() {
    var next = session.nextEvent();
    if (messageUntil > Date.now()) next = next ? Math.min(messageUntil, next) : messageUntil;
    if (timer && timerAt === next) return;
    if (timer) timer.invalidate;
    timer = null;
    timerAt = next;
    if (next) {
        timer = $.NSTimer.scheduledTimerWithTimeIntervalTargetSelectorUserInfoRepeats(
            Math.max(0.05, (next - Date.now()) / 1000), owner, 'checkClock:', null, false);
    }
}
function refresh() {
    refreshMenu();
    updateEditor();
    schedule();
}
function tick(force) {
    var now = Date.now(), oldQuiet = session.quiet;
    if (timer && (!timer.valid || timerAt <= now)) timerAt = 0;
    if (messageUntil && messageUntil <= now) { messageUntil = 0; force = true; }
    var prompt = session.check(now);
    if (force || prompt || oldQuiet !== session.quiet) refresh();
    else schedule();
    if (prompt) showEditor(false);
}
function launchWorkNote() {
    if (ready) { reopen(); return; }
    app = $.NSApplication.sharedApplication;
    app.setActivationPolicy($.NSApplicationActivationPolicyAccessory);
    registerActions();
    journal = new Journal(config.folder || ($.NSHomeDirectory().js + '/工作小记'));
    statusItem = $.NSStatusBar.systemStatusBar.statusItemWithLength($.NSVariableStatusItemLength);
    welcome = makeWelcome();
    editor = makeEditor();
    refresh();
    $.NSWorkspace.sharedWorkspace.notificationCenter.addObserverSelectorNameObject(
        owner, 'wakeUp:', $.NSWorkspaceDidWakeNotification, null);
    ready = true;
    bringForward(welcome);
    try { journal.ensure(); } catch (e) { showError(e); }
}
function reopen() {
    if (!ready) return;
    if (session.due) showEditor(true);
    else bringForward(welcome);
}
function idle() {
    if (ready) tick();
    return 60;
}
