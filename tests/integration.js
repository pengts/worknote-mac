// Linked into the short-lived local test bundle only. Exercises our own
// controller, NSPanel and NSTimer in the real applet event loop.
var testOwner, testTimer, stage = 0;
function trace(line) {
    $.NSFileHandle.fileHandleWithStandardError.writeData($(line + '\n').dataUsingEncoding(4));
    $(line + '\n').writeToFileAtomicallyEncodingError(config.folder + '-result-' + stage + '.txt', true, 4, null);
}
function failTest(e) {
    trace('FAIL stage ' + stage + ': ' + String(e) + ' | ' + e.line + ' | ' + e.stack);
    $.NSApplication.sharedApplication.terminate(null);
}
function verify(value, label) { if (!value) throw Error(label); }
function sendToController(control) {
    verify(app.sendActionToFrom(control.action, control.target, control), 'action not handled');
}
function chooseCommand(title, parent) {
    var command = (parent || menu).itemWithTitle(title);
    verify(!command.isNil() && command.enabled, 'missing command ' + title);
    sendToController(command);
}
function nextTest(ms) {
    stage++;
    testTimer = $.NSTimer.scheduledTimerWithTimeIntervalTargetSelectorUserInfoRepeats(
        ms/1000, testOwner, 'step:', null, false);
}
function saveView(view, suffix) {
    var rep = view.bitmapImageRepForCachingDisplayInRect(view.bounds);
    view.cacheDisplayInRectToBitmapImageRep(view.bounds, rep);
    rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $({}))
        .writeToFileAtomically(config.folder + '-' + suffix + '.png', true);
}
function testStep() {
    try {
        if (stage === 1) {
            verify(ready, 'launch');
            verify(menu.numberOfItems > 4, 'menu');
            trace('PASS launch; welcome visible ' + welcome.visible + '/' + welcome.isVisible);
            saveView(welcome.contentView, 'welcome');
            chooseCommand('开始工作');
            verify(session.due && timerAt, 'start');
            chooseCommand('提前存档…');
            verify(editor.isVisible, 'early archive panel');
            sendToController(saveButton);
            verify(editor.isVisible && hint.stringValue.js === '请先写一句工作总结。', 'empty validation');
            input.stringValue = '提前存档测试';
            sendToController(input);
            verify(input.stringValue.js === '', 'save early');
            chooseCommand('直到手动恢复', menu.itemWithTitle('勿扰').submenu);
            verify(session.quiet === -1, 'indefinite mute');
            chooseCommand('关闭勿扰');
            verify(!session.quiet, 'manual resume');
            chooseCommand('2 小时', menu.itemWithTitle('勿扰').submenu);
            verify(session.quiet && !session.pending, 'mute');
            nextTest(config.hour + 400);
        } else if (stage === 2) {
            verify(!session.pending && session.quiet && !editor.isVisible, 'quiet deadline');
            trace('PASS early save; no reminder during quiet time');
            nextTest(config.hour + 600);
        } else if (stage === 3) {
            verify(session.pending && !session.quiet && editor.isVisible, 'scheduled reminder');
            saveView(editor.contentView, 'reminder');
            trace('PASS timer fired after DND; nonmodal prompt visible');
            sendToController(laterButton);
            verify(!session.pending && session.due, 'snooze');
            nextTest(config.later + 500);
        } else if (stage === 4) {
            verify(session.pending && editor.isVisible, 'remind again');
            input.stringValue = '按时记录测试';
            sendToController(saveButton);
            verify(!session.pending && session.due && !editor.isVisible, 'save');
            chooseCommand('结束工作');
            verify(!session.due && !session.quiet, 'stop');
            trace('PASS snooze; save; stop');
            nextTest(config.hour + 500);
        } else {
            verify(!editor.isVisible && !session.pending && !session.due, 'stays stopped');
            var lines = $.NSString.stringWithContentsOfFileEncodingError(journal.path, 4, Ref()).js.trim().split('\n');
            verify(lines.length === 2 && lines[0].endsWith('提前存档测试') && lines[1].endsWith('按时记录测试'), 'append verification');
            trace('PASS all integration checks');
            app.terminate(null);
        }
    } catch (e) { failTest(e); }
}
function run() {
    try {
        ObjC.registerSubclass({name:'WorkNoteTestRunner',superclass:'NSObject',methods:{
            'step:':{types:['void',['id']],implementation:testStep}
        }});
        testOwner = $.WorkNoteTestRunner.alloc.init;
        launchWorkNote();
        nextTest(400);
    } catch (e) { failTest(e); }
}
