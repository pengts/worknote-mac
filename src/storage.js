ObjC.import('Foundation');


function Journal(folder) {
    this.folder = folder;
    this.path = folder + '/工作记录.txt';
}
Journal.prototype.ensure = function () {
    var fm = $.NSFileManager.defaultManager;
    var err = Ref();
    if (!fm.createDirectoryAtPathWithIntermediateDirectoriesAttributesError(
            this.folder, true, $({NSFilePosixPermissions: 448}), err)) {
        throw Error('无法创建记录文件夹。');
    }
    if (!fm.fileExistsAtPath(this.path)) {
        // NSDataWritingWithoutOverwriting avoids truncating an existing log.
        var ok = $('').dataUsingEncoding($.NSUTF8StringEncoding)
            .writeToFileOptionsError(this.path, $.NSDataWritingWithoutOverwriting, err);
        if (!ok && !fm.fileExistsAtPath(this.path)) throw Error('无法创建记录文件。');
        if (ok) fm.setAttributesOfItemAtPathError($({NSFilePosixPermissions: 384}), this.path, err);
    }
    var attrs = fm.attributesOfItemAtPathError(this.path, err);
    if (attrs.isNil()) throw Error('无法访问记录文件。');
    if (attrs.objectForKey($.NSFileType).js !== $.NSFileTypeRegular.js) {
        throw Error('“工作记录.txt”不是普通文件，请检查记录文件夹。');
    }
};
Journal.prototype.append = function (time, summary) {
    var line = entry(time, summary);
    this.ensure();
    var err = Ref(), size = Ref();
    var h = $.NSFileHandle.fileHandleForUpdatingURLError($.NSURL.fileURLWithPath(this.path), err);
    if (h.isNil()) throw Error('无法写入记录。');
    try {
        if (!h.seekToEndReturningOffsetError(size, err)) throw Error('无法定位到文件末尾。');
        // A user may have edited the text file and removed its last newline.
        if (Number(size[0]) > 0) {
            if (!h.seekToOffsetError(Number(size[0]) - 1, err)) throw Error('无法读取文件末尾。');
            var tail = h.readDataUpToLengthError(1, err);
            if (tail.isNil()) throw Error('无法读取文件末尾。');
            if (!tail.isEqualToData($('\n').dataUsingEncoding($.NSUTF8StringEncoding))) line = '\n' + line;
            if (!h.seekToEndReturningOffsetError(size, err)) throw Error('无法定位到文件末尾。');
        }
        if (!h.writeDataError($(line).dataUsingEncoding($.NSUTF8StringEncoding), err)) {
            throw Error('写入失败，请检查文件夹权限和磁盘空间。');
        }
        if (!h.synchronizeAndReturnError(err)) throw Error('请检查文件是否已保存。');
    } finally {
        h.closeAndReturnError(Ref());
    }
};
