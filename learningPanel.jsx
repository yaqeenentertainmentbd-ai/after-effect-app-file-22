/*
 * Copyright 2022 LABOR.digital
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * Last modified: 2022.10.05 at 15:24
 */

/**
 * 	Premiere Learning Panel: JSX Module
 *
 *	@author: Florian Lange <f.lange@labor.digital>
 *	LABOR – Agentur für moderne Kommunikation GmbH, Mainz, Germany
 * 	https://labor.digital
 *
 */

//"that" is the global "this" of JSX for potential object inspection
var that = $.that;

var learningPanelRadon = (function () {
    var globals = {};

    globals.fromJsCallbacks = {
        /**
         * this function has to be available for all point product panels
         * overwrite in point product specific JSX file
         */
        getCurrentProjectName: function () {
            return '';
        },

        /**
         * this function has to be available for all point product panels
         * overwrite in point product specific JSX file
         */
        setExtensionPersistent: function (extensionId) {
            return true;
        },
    };

    var methods = {
        getAllProps: function (obj) {
            var props = [];

            do {
                props = props.concat(Object.getOwnPropertyNames(obj));
            } while ((obj = Object.getPrototypeOf(obj)));

            return props;
        },

        isJsonString: function (str) {
            try {
                JSON.parse(str);
            } catch (e) {
                return false;
            }

            return true;
        },

        /**
         * JS can listen to this via:
         * 	environmentVars.csInterface.addEventListener("My Custom Event", function( e ) { var eventData = e.data; });
         */
        triggerCustomEvent: function (eventName, eventData) {
            var safeStringify = function (data) {
                var str;

                //TODO: sometimes in dev debugging the JSON.stringify fails, what's the property in data which make it fail (e.g. layer.lightType)?
                // use try to check for type since some properties will throw AE errors when trying to access them, resulting in JSON break
                // info: the property is set to the object but throws an error when trying to access it

                try {
                    str = JSON.stringify(data, function (key, val) {
                        if (typeof val === 'function') return val.toString(); //can't JSON stringify function, so we pass as string

                        return val;
                    });
                } catch (e) {
                    dataForDebug = {
                        errorOnStringify: true,
                        typeofData: typeof data,
                        props: methods.getAllProps(data),
                    };

                    str = JSON.stringify(dataForDebug);
                }

                return str;
            };

            var eoName = Folder.fs === 'Macintosh' ? 'PlugPlugExternalObject' : 'PlugPlugExternalObject.dll';

            //lib has to be instanciated to can construct new CSXSEvent
            var mylib = new ExternalObject('lib:' + eoName);

            var eventObj = new CSXSEvent();

            eventObj.type = eventName;

            if (typeof eventData !== 'undefined') eventObj.data = typeof eventData === 'string' ? eventData : safeStringify(eventData);

            eventObj.dispatch();
        },

        /**
         * @description this will debug out in browser console.log
         * 		only possible, when in JS the code is listening to eventName "dbg"
         */
        dbg: function () {
            var msg = arguments[0];

            //if we receive multiple arguments, we create an array to forward it to the JS debugging
            if (arguments.length > 1) {
                msg = [];
                for (var i = 0; i < arguments.length; i++) {
                    msg.push(arguments[i]);
                }
            }
            methods.triggerCustomEvent('dbg', msg);
        },

        getAppVersion: function () {
            return app.version;
        },

        /**
         * @param path expects path with "/"-style separators
         *
         * @returns path with system style separators
         */
        getCleanPath: function (path) {
            var separator = methods.getSeparator();
            return path.replace(/\//g, separator);
        },

        /**
         * @param path expects path with any separators
         *
         * @returns path with "/"-style separators
         */
        getPathWithSlashes: function (path) {
            return path.replace(/\\/g, '/');
        },

        getSeparator: function () {
            return Folder.fs == 'Macintosh' ? '/' : '\\';
        },

        getFilenameFromPath: function (path) {
            return path.replace(/^.*[\\\/]/, '');
        },

        /**
         * @description generic function to handle the JS->JSX->JS way
         */
        callFromJs: function (functionId, payload) {
            methods.dbg('JSX callFromJs');
            var callbacks = globals.fromJsCallbacks;

            if (typeof callbacks[functionId] !== 'undefined') {
                try {
                    return JSON.stringify(
                        callbacks[functionId](
                            typeof payload !== 'undefined' ? (methods.isJsonString(payload) ? JSON.parse(payload) : payload) : undefined
                        )
                    );
                } catch (e) {
                    methods.dbg('error: exception when calling to "' + functionId + '" via callFromJs', e);
                    return false;
                }
            } else {
                methods.dbg('error: call to "' + functionId + '" not defined in callFromJs');
                return false;
            }
        },

        extendCallFromJs: function (functions) {
            for (var funcName in functions) {
                // skip loop if the property is from prototype
                if (!functions.hasOwnProperty(funcName)) continue;

                globals.fromJsCallbacks[funcName] = functions[funcName];
            }
        },

        extendMethods: function (otherMethods) {
            for (var methodName in methods) {
                // skip loop if the property is from prototype
                if (!methods.hasOwnProperty(methodName)) continue;

                otherMethods[methodName] = methods[methodName];
            }
        },
    };

    //shortcuts
    var dbg = methods.dbg;

    //return public methods & properties
    return {
        methods: methods,
    };
})();

//make accessible for JS via $
$.learningPanelRadonMethods = learningPanelRadon.methods;
