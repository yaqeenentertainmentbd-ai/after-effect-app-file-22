/**
 * Base JSX file from CEP GIT
 * Only used to load JSX files singular or whole directory
 */

// here we create the JSX helpers to eval files
// in order to load all the JSX application files

/* START dont touch these code */
if (typeof $ == 'undefined') {
    $ = {};
}

$._ext = {
    //Evaluate a file and catch the exception.
    evalFile: function (path) {
        try {
            $.evalFile(path);
        } catch (e) {
            alert('Exception:' + e);
        }
    },
    // Evaluate all the files in the given folder
    evalFiles: function (jsxFolderPath) {
        var folder = new Folder(jsxFolderPath);
        if (folder.exists) {
            var jsxFiles = folder.getFiles('*.jsx');
            for (var i = 0; i < jsxFiles.length; i++) {
                var jsxFile = jsxFiles[i];
                $._ext.evalFile(jsxFile);
            }
        }
    },
};
/* END dont touch these code */

$.that = this;
