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
 * Last modified: 2022.10.05 at 15:27
 */

/**
 * 	Premiere Learning Panel: JSX Module
 * 	for After Effects v15.1.1+
 *
 *	@author: Florian Lange <f.lange@labor.digital>
 *	LABOR – Agentur für moderne Kommunikation GmbH, Mainz, Germany
 * 	https://labor.digital
 *
 */

//"that" is the global "this" of JSX for potential object inspection
var that = $.that;

var learningPanelRadon = (function () {
    var globals = {
        lastOpenedFilename: false,
        detectedOpenedProject: false,
    };

    var methods = {
        /**
         * @param {*} item: either item with properties like e.g. layer OR a propertiesGroup
         *
         * @returns {array} array of property info objects (containing the native properties and propertiesGroups)
         */
        getPropertiesForInspection: function (item) {
            var props = [];

            if (item) {
                for (var i = 1; i <= item.numProperties; i++) {
                    var origProp = item.property(i);

                    var propForDebug = {
                        origProp: origProp,
                    };

                    //recursion on propertyGroups
                    if (origProp.numProperties) propForDebug.group = methods.getPropertiesForInspection(origProp);

                    props.push(propForDebug);
                }
            }

            return props;
        },

        /**
         * @param {*} item: either item with properties like e.g. layer OR a propertiesGroup
         *
         * @returns {array} array of property info objects (containing subset of keys for stringifying to console.log)
         */
        getPropertiesForInspectionStringified: function (item) {
            var propsForStringify = [];

            if (item) {
                for (var i = 1; i <= item.numProperties; i++) {
                    var origProp = item.property(i);

                    var propForStringify = {
                        matchName: origProp.matchName,
                        name: origProp.name,
                        enabled: origProp.enabled,
                        active: origProp.active,
                        isPropGroup: origProp.numProperties ? true : false,
                    };

                    if (origProp.propertyValueType != PropertyValueType.NO_VALUE) {
                        //we can't stringify the non-simple types for JSON without breaking it
                        if (
                            typeof origProp.value == 'string' ||
                            typeof origProp.value == 'number' ||
                            typeof origProp.value == 'boolean' ||
                            //Array.isArray(origProp.value)
                            // todo move to shims
                            ( Object.prototype.toString.apply( origProp.value ) === '[object Array]' )
                        )
                            propForStringify.value = origProp.value;
                    }

                    //recursion on propertyGroups
                    if (origProp.numProperties) propForStringify.group = methods.getPropertiesForInspectionStringified(origProp);

                    propsForStringify.push(propForStringify);
                }
            }

            return propsForStringify;
        },

        /**
         * @param {*} item: any item, type, var etc.
         * @param {string} [customVarName]: name of var to display the item at in XSTK
         *
         * @description will debug out the item in XSTK on default var name `aaaDebugOut` or a custom name
         */
        dbgInToolkit: function (item, customVarName) {
            var varName = customVarName ? customVarName : 'aaaDebugOut';
            that[varName] = item;

            dbg('wrote object debug info to XSTK on `' + varName + '`. Make sure to refresh XSTK by using e.g. `void(0);`');
        },

        /**
         * @param {string} [path] full path
         * @param {boolean} openAsTemplate flag if to open as template instead of open as standard project
         */
        openProject: function (path, openAsTemplate) {
            if (!path) {
                //with dialog
                app.open();
            } else {
                //without dialog
                var projectFile = new File(path);

                if (projectFile.exists) {
                    if (openAsTemplate) app.openTemplate(projectFile);
                    else app.open(projectFile);

                    globals.lastOpenedFilename = projectFile.name;
                }
            }

            return path;
        },

        closeProject: function (saveOptions) {
            app.project.close(saveOptions);
        },

        /**
         * @returns {string|boolean} projectName or false
         */
        getCurrentProjectName: function () {
            //not the best way: since we are using AET files in AE, we are not possible to get the name (since it isn't saved as a project yet).
            //so we store the last opened file on opening and simply return it here
            var projectName = globals.lastOpenedFilename;

            //decodeURI the name since AE will return it encoded
            if (typeof projectName === 'string') projectName = decodeURI(projectName);

            return projectName;
        },

        /**
         * @param {string} itemName
         * @param {string} [itemType]
         */
        getItemByName: function (itemName, itemType) {
            var foundItem = null;

            if (itemName) {
                var numItems = app.project.numItems;
                for (var i = 1; i <= numItems; i++) {
                    var item = app.project.item(i);

                    if (item.name === itemName && (!itemType || methods.getItemType(item) === itemType)) {
                        foundItem = item;
                        break;
                    }
                }
            }

            return foundItem;
        },

        /**
         * @param {string} [itemType] composition, file
         */
        getItemsCount: function (itemType) {
            if (!itemType) itemType = false;

            var projectItemCount = 0;

            for (var i = 1; i <= app.project.items.length; i++) {
                var item = app.project.items[i];

                if (!itemType || methods.getItemType(item) === itemType) projectItemCount++;
            }

            return projectItemCount;
        },

        /**
         * @returns {string} composition | file | unknown (todo)
         */
        getItemType: function (item) {
            var itemType;

            if (item) {
                //we check for type "composition" by checking for property "bgColor" which is only available for comp items
                if (typeof item.bgColor !== 'undefined') itemType = 'composition';
                //we check for type "file" by checking for property "file" which is only available for footage items
                else if (typeof item.file !== 'undefined') itemType = 'file';
                else itemType = 'unknown (todo)';
            }

            return itemType;
        },

        isItemSelected: function (item) {
            return item && item.selected ? true : false;
        },

        getActiveComposition: function () {
            var activeComposition = null;
            var activeItem = app.project.activeItem;

            if (activeItem && methods.getItemType(activeItem) === 'composition') {
                activeComposition = activeItem;

                //it can be that the composition is active, but not opened: open the composition
                //activeComposition.openInViewer(); //TODO: only "openInViewer" if not already opened!
            }

            return activeComposition;
        },

        isCompositionActive: function (compositionItem) {
            return compositionItem && compositionItem.selected && compositionItem == app.project.activeItem ? true : false;
        },

        /**
         * @param {compositionItem} [compositionItem] else will use active composition (if there is any)
         *
         * @returns false or float
         */
        getCompositionCti: function (compositionItem) {
            var cti = false;

            if (!compositionItem) compositionItem = methods.getActiveComposition();

            if (compositionItem) cti = compositionItem.time;

            return cti;
        },

        /**
         * @param {string} layerName
         * @param {compositionItem} [compositionItem] else will use active composition (if there is any)
         *
         * @returns null or layerObject
         */
        getLayerByName: function (layerName, compositionItem) {
            var foundLayer = null;

            if (!compositionItem) compositionItem = methods.getActiveComposition();

            if (compositionItem) {
                var numLayers = compositionItem.numLayers;
                for (var i = 1; i <= numLayers; i++) {
                    var layer = compositionItem.layer(i);

                    if (layer.name === layerName) {
                        foundLayer = layer;
                        break;
                    }
                }
            }

            return foundLayer;
        },

        /**
         * @param {compositionItem} [compositionItem] else will use active composition (if there is any)
         *
         * @returns false for wrong items like footage (can't have layers)
         */
        getLayersCount: function (compositionItem) {
            var layersCount = false;

            if (!compositionItem) compositionItem = methods.getActiveComposition();

            if (compositionItem) {
                if (typeof compositionItem.layers !== 'undefined') layersCount = compositionItem.layers.length;
            }

            return layersCount;
        },

        /**
         * @returns {boolean|number} false or index (0-based)
         */
        getLayerIndex: function (layer) {
            var index = false;

            if (layer) index = layer.index - 1;

            return index;
        },

        /**
         * @param {layer} layer
         * @param {number|string} index "first"| "last" | number (0-based)
         *
         * @description will set layer to index. won't do if is already on index (to prevent project getting dirty unneccessarily)
         *
         * AE is using 1-based indices for layer.index!
         */
        setLayerIndex: function (layer, index) {
            if (layer) {
                var compositionItem = layer.containingComp;
                var totalLayers = compositionItem.numLayers;

                if (index == 'first' && layer.index != 1) layer.moveToBeginning();
                else if (index == 'last' && layer.index != totalLayers) layer.moveToEnd();
                else {
                    if (index < totalLayers && layer.index != index + 1) {
                        if (index == totalLayers - 1) layer.moveToEnd();
                        else layer.moveBefore(compositionItem.layer(index + 1));
                    }
                }
            }
        },

        /**
         * @param {layer} layer
         *
         * @returns {boolean|float} duration as float or false
         */
        getLayerDuration: function (layer) {
            var duration = false;

            if (layer) duration = layer.outPoint - layer.inPoint;

            return duration;
        },

        /**
         * @param {layer} layer
         *
         * @returns {boolean|float} start as float or false
         */
        getLayerStart: function (layer) {
            var start = false;

            if (layer) start = layer.inPoint;

            return start;
        },

        /**
         * @param {layer} layer
         * @param {string} propertyName
         * @param {number} [keyframeIndex] index of keyframe (0-based)
         *
         * @returns {null|any} null or the value
         *
         * @description returns the value at the current CTI or at given keyframe
         */
        getLayerPropertyValue: function (layer, propertyName, keyframeIndex) {
            var value = null;

            if (layer) {
                var property = layer[propertyName];

                value = methods.getPropertyValue(property, keyframeIndex);
            }

            return value;
        },

        /**
         * @param {layer} layer
         * @param {boolean} [singleLayerOnly] if set only returns true if only the one layer is selected
         */
        isLayerSelected: function (layer, singleLayerOnly) {
            var isSelected = false;

            if (layer) {
                var compositionItem = layer.containingComp;
                var selectedLayers = compositionItem.selectedLayers;
                for (var i = 0; i < selectedLayers.length; i++) {
                    if (selectedLayers[i] == layer && (!singleLayerOnly || selectedLayers.length == 1)) {
                        isSelected = true;
                        break;
                    }
                }
            }

            return isSelected;
        },

        /**
         * @param {layer} layer
         * @param {string} propertyName
         * @param {string} [effectName]
         *
         * @returns {false|numer} false or number of keyframes
         */
        getKeyframesCount: function (layer, propertyName, effectName) {
            var count = false;

            if (layer) {
                var property;

                if (effectName) {
                    var effect = layer.effect[effectName];
                    if (effect)
                        //watch out: can only use round brackets to retrieve property()!
                        property = effect.property(propertyName);
                } else {
                    property = layer[propertyName];
                }

                if (property) count = property.numKeys;
            }

            return count;
        },

        /**
         * @param {layer} layer
         * @param {string} effectName
         *
         * @returns {boolean}
         */
        hasEffect: function (layer, effectName) {
            var hasEffect = false;

            if (layer) {
                var effect = layer.effect[effectName];
                //effect will be either null or a propertyGroup object
                if (effect) hasEffect = true;
            }

            return hasEffect;
        },

        /**
         * @param {layer} layer
         * @param {string} effectName
         * @param {string} propertyName
         * @param {number} [keyframeIndex] index of keyframe (0-based)
         *
         * @returns {null|any} null or the value
         */
        getEffectValue: function (layer, effectName, propertyName, keyframeIndex) {
            var value = null;

            if (layer) {
                var effect = layer.effect[effectName];
                if (effect) {
                    //watch out: can only use round brackets to retrieve property()!
                    var effectProperty = effect.property(propertyName);
                    value = methods.getPropertyValue(effectProperty, keyframeIndex);
                }
            }

            return value;
        },

        /**
         * @param {property} property
         * @param {number} [keyframeIndex] 0-based
         */
        getPropertyValue: function (property, keyframeIndex) {
            var value = null;

            if (property) {
                if (typeof keyframeIndex === 'undefined') value = property.value;
                else {
                    var keyframesCount = property.numKeys;

                    if (keyframeIndex < keyframesCount)
                        //AE is using 1-based indices
                        value = property.keyValue(keyframeIndex + 1);
                }
            }

            return value;
        },

        /**
         * @param {composition} compositionItem
         */
        getRenderQueueItem: function (compositionItem) {
            var rqItem = false;

            if (compositionItem) {
                var renderQueue = app.project.renderQueue;

                for (var i = 1; i <= renderQueue.numItems; i++) {
                    var rqItemTemp = renderQueue.item(i);

                    if (rqItemTemp.comp == compositionItem) {
                        rqItem = rqItemTemp;
                        break;
                    }
                }
            }

            return rqItem;
        },

        /**
         * @param {composition} compositionItem
         */
        getRenderQueueSettings: function (compositionItem) {
            var rqSettings = false;

            if (compositionItem) {
                var rqItem = methods.getRenderQueueItem(compositionItem);

                if (rqItem) rqSettings = rqItem.getSettings();
            }
            return rqSettings;
        },

        /**
         * @param {composition} compositionItem
         */
        getOutputModuleSettings: function (compositionItem) {
            var omSettings = false;

            if (compositionItem) {
                var rqItem = methods.getRenderQueueItem(compositionItem);

                if (rqItem) {
                    //TODO: what is returned by other outputModule( 2... )?
                    var outputModule = rqItem.outputModule(1);
                    if (outputModule) omSettings = outputModule.getSettings();
                }
            }
            return omSettings;
        },

        /**
         * @param {composition} compositionItem
         */
        getRenderQueueStatus: function (compositionItem) {
            var status = false;
            if (compositionItem) {
                var rqItem = methods.getRenderQueueItem(compositionItem);

                if (rqItem) status = rqItem.status;
            }
            return status;
        },

        /**
         * @param {string} [path]
         *
         * @returns {boolean} if the operation was successful
         *
         * @description Sets the folder that will be shown in the file import dialog.
         *      This location will be used as an override until setDefaultImportFolder() is called with no paramters, or until the app quits.
         */
        setImportPath: function (path) {
            var result;

            if (path && path !== '') {
                path = methods.getCleanPath(path);
                var importFolder = new Folder(path);

                if (importFolder.exists) result = app.project.setDefaultImportFolder(importFolder);
                else result = false;
            } else {
                result = app.project.setDefaultImportFolder();
            }

            return result;
        },
    };

    // import the methods from common learnPanel module
    $.learningPanelRadonMethods.extendMethods(methods);

    //extend the callFromJs
    methods.extendCallFromJs({
        /**
         * @param {object} payload
         * @param {string} payload.compositionName
         */
        getRenderQueueStatus: function (payload) {
            var status = methods.getRenderQueueStatus(methods.getItemByName(payload.compositionName));

            var valsStartedRender = [RQItemStatus.RENDERING, RQItemStatus.DONE];

            var statusMapped = valsStartedRender.indexOf(status) !== -1 ? 'startedRender' : 'other';

            /*
            available status:
                RQItemStatus.WILL_CONTINUE: Rendering process has been paused.
                RQItemStatus.NEEDS_OUTPUT: Item lacks a valid output path.
                RQItemStatus.UNQUEUED: Item is listed in the Render Queue panel but composition is not ready to render.
                RQItemStatus.QUEUED: Composition is ready to render.
                RQItemStatus.RENDERING: Composition is rendering
                RQItemStatus.USER_STOPPED: Rendering process was stopped by user or script.
                RQItemStatus.ERR_STOPPED: Rendering process was stopped due to an error.
                RQItemStatus.DONE: Rendering process for the item is complete.
            */

            return {
                status: status,
                statusMapped: statusMapped,
            };
        },

        /**
         * @param {object} payload
         * @param {string} payload.compositionName
         */
        getOutputModuleSettings: function (payload) {
            var settings = methods.getOutputModuleSettings(methods.getItemByName(payload.compositionName));

            return settings;
        },

        /**
         * @param {object} payload
         * @param {string} payload.compositionName
         */
        getRenderQueueSettings: function (payload) {
            var settings = methods.getRenderQueueSettings(methods.getItemByName(payload.compositionName));

            return settings;
        },

        /**
         * @param {object} payload
         * @param {string} payload.compositionName
         *
         * @returns {boolean}
         */
        doesRenderQueueItemExist: function (payload) {
            var item = methods.getRenderQueueItem(methods.getItemByName(payload.compositionName));

            return item ? true : false;
        },

        /**
         * @param {object} payload
         * @param {string} payload.layerName
         * @param {boolean} [payload.singleLayerOnly]
         *
         * @returns {boolean}
         */
        isLayerSelected: function (payload) {
            var isActive = methods.isLayerSelected(methods.getLayerByName(payload.layerName), payload.singleLayerOnly);

            return isActive;
        },

        /**
         * @param {object} payload
         * @param {string} payload.layerName
         * @param {string} [payload.compositionName]
         * @param {string} payload.effectName
         * @param {any} payload.propertyName
         * @param {number} [payload.keyframeIndex]
         *
         * @returns {any} null or the value
         */
        getEffectValue: function (payload) {
            var effectValue = methods.getEffectValue(
                methods.getLayerByName(payload.layerName, methods.getItemByName(payload.compositionName)),
                payload.effectName,
                payload.propertyName,
                payload.keyframeIndex
            );

            return effectValue;
        },

        /**
         * @param {object} payload
         * @param {string} payload.layerName
         * @param {string} [payload.compositionName]
         * @param {string} payload.effectName
         *
         * @returns {boolean}
         */
        hasEffect: function (payload) {
            var hasEffect = methods.hasEffect(
                methods.getLayerByName(payload.layerName, methods.getItemByName(payload.compositionName)),
                payload.effectName
            );

            return hasEffect;
        },

        /**
         * @param {object} payload
         * @param {string} payload.layerName
         * @param {string} [payload.compositionName]
         * @param {string} payload.propertyName
         * @param {string} payload.effectName
         *
         * @returns {number|boolean}
         */
        getKeyframesCount: function (payload) {
            var count = methods.getKeyframesCount(
                methods.getLayerByName(payload.layerName, methods.getItemByName(payload.compositionName)),
                payload.propertyName,
                payload.effectName
            );

            return count;
        },

        /**
         * @param {object} payload
         * @param {string} payload.layerName
         * @param {string} [payload.compositionName]
         * @param {string} payload.propertyName
         * @param {number} payload.keyframeIndex
         *
         * @returns {any} null or the value
         */
        getLayerPropertyValue: function (payload) {
            var value = methods.getLayerPropertyValue(
                methods.getLayerByName(payload.layerName, methods.getItemByName(payload.compositionName)),
                payload.propertyName,
                payload.keyframeIndex
            );

            return value;
        },

        /**
         * @param {object} payload
         * @param {string} [payload.compositionName]
         *
         * @returns {number|boolean}
         */
        getCompositionCti: function (payload) {
            var cti = methods.getCompositionCti(methods.getItemByName(payload.compositionName));

            return cti;
        },

        /**
         * @param {object} payload
         * @param {string} payload.layerName
         * @param {string} [payload.compositionName]
         *
         * @returns {number|boolean}
         */
        getLayerStart: function (payload) {
            var start = methods.getLayerStart(methods.getLayerByName(payload.layerName, methods.getItemByName(payload.compositionName)));

            return start;
        },

        /**
         * @param {object} payload
         * @param {string} payload.layerName
         * @param {string} [payload.compositionName]
         *
         * @returns {number|boolean}
         */
        getLayerDuration: function (payload) {
            var duration = methods.getLayerDuration(methods.getLayerByName(payload.layerName, methods.getItemByName(payload.compositionName)));

            return duration;
        },

        /**
         * @param {object} payload
         * @param {string} payload.layerName
         * @param {string|number} payload.index
         * @param {string} [payload.compositionName]
         *
         * @returns {boolean} true
         */
        setLayerIndex: function (payload) {
            var compositionItem = methods.getItemByName(payload.compositionName);
            methods.setLayerIndex(methods.getLayerByName(payload.layerName, compositionItem), payload.index);

            return true;
        },

        /**
         * @param {object} payload
         * @param {string} payload.layerName
         * @param {string|number} payload.index
         * @param {string} [payload.compositionName]
         *
         * @returns {boolean}
         */
        isLayerAtIndex: function (payload) {
            var isAtIndex = false;
            var index = payload.index;

            var compositionItem = methods.getItemByName(payload.compositionName);
            var layerIndex = methods.getLayerIndex(methods.getLayerByName(payload.layerName, compositionItem));

            if (layerIndex !== false) {
                if (index == 'first' && layerIndex === 0) isAtIndex = true;
                else if (index == 'last' && layerIndex === methods.getLayersCount(compositionItem) - 1) isAtIndex = true;
                else if (layerIndex === index) isAtIndex = true;
            }

            return isAtIndex;
        },

        /**
         * @param {object} payload
         * @param {string} payload.compositionName
         *
         * @returns {boolean}
         */
        isCompositionActive: function (payload) {
            return methods.isCompositionActive(methods.getItemByName(payload.compositionName));
        },

        /**
         * @param {object} payload
         * @param {string} payload.itemName
         * @param {string} [payload.itemType]
         *
         * @returns {boolean}
         */
        doesItemExist: function (payload) {
            var item = methods.getItemByName(payload.itemName, payload.itemType);
            return item ? true : false;
        },

        /**
         * @param {object} payload
         * @param {string} payload.itemName
         * @param {string} [payload.itemType]
         * @param {boolean} payload.selected
         *
         * @returns {boolean} selected
         */
        setItemSelected: function (payload) {
            var item = methods.getItemByName(payload.itemName, payload.itemType);

            var selected = false;
            if (item) {
                item.selected = payload.selected;
                selected = methods.isItemSelected(item);
            }

            return selected;
        },

        /**
         * @param {object} payload
         * @param {string} payload.layerName
         * @param {string} [payload.compositionName]
         *
         * @returns {boolean}
         */
        doesLayerExist: function (payload) {
            var layer = methods.getLayerByName(payload.layerName, methods.getItemByName(payload.compositionName, 'composition'));
            return layer ? true : false;
        },

        /**
         * @param {object} payload
         * @param {string} payload.saveOptions prompt (=default) | force | discard
         *
         * @returns {boolean} true
         */
        closeProject: function (payload) {
            var saveOptions = payload.saveOptions;
            var saveOptionsVal = CloseOptions.PROMPT_TO_SAVE_CHANGES;

            if (saveOptions) {
                if (saveOptions == 'prompt') saveOptionsVal = CloseOptions.PROMPT_TO_SAVE_CHANGES;
                else if (saveOptions == 'force') saveOptionsVal = CloseOptions.SAVE_CHANGES;
                else if (saveOptions == 'discard') saveOptionsVal = CloseOptions.DO_NOT_SAVE_CHANGES;
            }

            methods.closeProject(saveOptionsVal);

            return true;
        },

        /**
         * @param {object} payload
         * @param {string} payload.projectUrl
         * @param {boolean} [payload.openOnlyIfNotAlreadyOpened]
         *
         * @returns {boolean} true
         */
        openProject: function (payload) {
            var projectPath = payload.projectUrl;
            var openOnlyIfNotAlreadyOpened = payload.openOnlyIfNotAlreadyOpened;

            if (!openOnlyIfNotAlreadyOpened || methods.getCurrentProjectName() !== methods.getFilenameFromPath(projectPath))
                methods.openProject(projectPath, true);

            return true;
        },

        /**
         * @returns {string|boolean} projectName or false
         */
        getCurrentProjectName: function () {
            return methods.getCurrentProjectName();
        },

        /**
         * @param {string} extensionId
         */
        setExtensionPersistent: function (extensionId) {
            app.setExtensionPersistent(extensionId, 1);
            return true;
        },

        /**
         * @param {object} payload
         * @param {string} [payload.itemType]
         *
         * @returns {number}
         */
        getItemsCount: function (payload) {
            var itemType = payload.itemType;

            return methods.getItemsCount(itemType);
        },

        /**
         * @param {object} payload
         * @param {string} [payload.compositionName]
         *
         * @returns {number}
         */
        getLayersCount: function (payload) {
            var compositionName = payload.compositionName;

            var composition = compositionName ? methods.getItemByName(compositionName, 'composition') : methods.getActiveComposition();

            return methods.getLayersCount(composition);
        },

        /**
         * @param {string} [path]
         *
         * @returns {object}
         *      object.origVal is always false since resetting the import path to the original path is done by setDefaultImportFolder( [false] ) later
         */
        setImportPath: function (path) {
            methods.setImportPath(path);
            return {
                origVal: false,
            };
        },

        getResourcePaths: function () {
            methods.dbg('JSX getResourcePaths');
            return {
                //todo: currently cutting of last slash, should be ommitted by API call to `app.learnPanelContentDirPath`
                learnPanelContentDirPath: methods.getPathWithSlashes(app.learnPanelContentDirPath).replace(/\/$/, ''),
            };
        },

        storeCurrentOpenProject: function () {
            globals.detectedOpenedProject = app.project;
            return true;
        },

        /**
         * there is no way to get the current open project for comparison, since it's only available if it was opened from disk,
         *  that means not working for e.g. template files or NEW project which wasn't saved yet.
         *
         * So we save a reference to the app.project and compare it later instead. If there was a new project opened in the meantime, the reference will throw an error
         */
        isStillCurrentOpenProject: function () {
            var isStillCurrentOpenProject;

            if (!globals.detectedOpenedProject) {
                // no detectedOpenedProject saved
                isStillCurrentOpenProject = false;
            } else {
                var currentOpenedProject = app.project;
                var openedProjectMatches = false;

                //we can't simply check for globals.detectedOpenedProject, but have to use try & catch on the comparison access
                try {
                    openedProjectMatches = currentOpenedProject == globals.detectedOpenedProject;
                } catch (err) {
                    //not able to access: project not available any more (probably there was a new project opened in the meantime)
                    openedProjectMatches = false;
                }

                isStillCurrentOpenProject = openedProjectMatches;
            }

            return isStillCurrentOpenProject;
        },

        test: function (payload) {
            if (payload && payload.length){
                try{
                    const callback = Function(payload);
                    return callback();
                }
                catch (e){
                    dbg('[JSX::test] eval error', e);
                    return false;
                }
            } else{
                dbg('[JSX::test] called successfully');
                
                /*
                you can debug in the following manner:
    
                // A) will console.log( myVar, myOtherVar ) via JS context
                dbg( myVar, myOtherVar );
    
                // B) will assign value to myVar1 in global JSX scope in ExtendScript Toolkit
                // Hint: you probably need to refresh the view in ExtendScript Toolkit to see it, e.g. use `void(0);`
                that.myVar1 = myVar2;
    
                // C) use the helper to inspect via XSTK
                // Hint: you probably need to refresh the view in ExtendScript Toolkit to see it, e.g. use `void(0);`
                methods.dbgInToolkit( myLayer );
    
                // D) use the helper to inspect all properties and nested properties of an object (like e.g. layer)
                var props = methods.getPropertiesForInspection( myLayer );
                methods.dbgInToolkit( props );
    
                var props2 = methods.getPropertiesForInspectionStringified( myLayer );
                methods.dbg( props2 );
    
                */
                
                return true;
            }
            
        },
    });

    //shortcuts
    var dbg = methods.dbg;

    //return public methods & properties
    return {
        callFromJs: methods.callFromJs,
    };
})();

//make accessible for JS via $
//watch out to use a unique name to prevent collision with old Learn panel
$.callFromJs_LearningPanelRadon = learningPanelRadon.callFromJs;
