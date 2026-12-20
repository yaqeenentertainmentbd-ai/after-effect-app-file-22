var isMac = Folder.fs === 'Macintosh';
var sep = isMac ? '/' : '\\';

var emojisFile = File($.fileName).path + sep + "emojis.js";
$.evalFile(emojisFile);

$._fio_index = {};
$._fio_AEFT_encoder_jobs = {};
$._fio = {
	/////////// HELPER FUNCTIONS /////////////
	generate_random_int: function(min, max) {
		min = Math.ceil(min);
		max = Math.floor(max);
		return Math.floor(Math.random() * (max - min)) + min;
	},

	hex_to_RGB: function(hex){
		if (hex.length == 7 && hex[0] == '#') hex = hex.slice(1, 7);
		if (hex.length == 6) {
			var h = "0123456789ABCDEF";
			var r = (h.indexOf(hex[0]) * 16 + h.indexOf(hex[1])) / 255;
			var g = (h.indexOf(hex[2]) * 16 + h.indexOf(hex[3])) / 255;
			var b = (h.indexOf(hex[4]) * 16 + h.indexOf(hex[5])) / 255;
			return [r, g, b];
		}
		return [0, 0, 0];
	},

	get_alpha_num_uid: function(num_char) {
		var index = "abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
		var result = "";
		while(result.length < (num_char + 1)){
			result += index.charAt(Math.floor(Math.random() * index.length));
		}
		return result;
	},

	create_multiline_comment: function(txt, line_len) {
		var arr = txt.split(' ');
		var arr_length = arr.length;
		if (arr_length > line_len) {
			var comment_text = "";
			while (arr_length > line_len) {
				var cur_line = arr.splice(0, line_len);
				cur_line.push('\n');
				comment_text += cur_line.join(' ');
				arr_length -= line_len;
			}
			comment_text += arr.join(' ');
			return comment_text;
		}
		return txt;
	},

	count_lines: function(txt) {
		var count = 0;
		for (var i = 0; i < txt.length; i++) {
			if (txt[i] == "\n") count++;
		}
		return count;
	},

	shorten_comment: function(txt, len) {
		var mask_text = txt;
		if (txt.length > len) {
			mask_text = txt.substring(0, len);
			if (mask_text[len-1] == " ") {
				mask_text = mask_text.substring(0, len-1);
			}	
			mask_text += "...";
		}
		return mask_text;
	},	

	//////////// BASIC ACTIONS ///////////////
	fio_get_project_file: function() {
		return app.project.file;
	},

	fio_get_current_projectId: function() {
		if (ExternalObject.AdobeXMPScript == undefined) ExternalObject.AdobeXMPScript = new ExternalObject('lib:AdobeXMPScript');
		var xmp_packet = new XMPMeta(app.project.xmpPacket);
		var schemaNS = XMPMeta.getNamespaceURI("xmpMM");
		try {
			var documentID = xmp_packet.getProperty(schemaNS, "xmpMM:DocumentID").toString();
			documentID = documentID.replace("xmp.did:", "");
			return documentID;
		} catch (error) {
			return undefined;
		}
	},

	fio_get_projectIds: function() {
		var projectId = this.fio_get_current_projectId();
		if (projectId) return JSON.stringify([projectId]);
		return '[]';
	},

	fio_get_sequence_name: function(comp_id) {
		var active_comp_name = this.fio_get_active_sequence_property("name");
		var comp = app.project.itemByID(parseInt(comp_id));
		if (comp instanceof CompItem) return encodeURIComponent(comp.name);
		return undefined;
	},

	fio_save_and_get_project_path: function() {
		app.project.save();
		if (app.project.file == null) return undefined;
		return encodeURIComponent(app.project.file.fsName);
	},

	fio_import_file: function(file_id, file_path, file_comments) {
		var project = app.project;
		var selected_folder = project.activeItem;
		if (selected_folder == null) selected_folder = project.rootFolder;
		else if (!(selected_folder instanceof FolderItem)) selected_folder = selected_folder.parentFolder;
		if (project != null) {
			var len = project.rootFolder.numItems;
			try {
				var imported_file = project.importFile(new ImportOptions(File(file_path)));
			} catch (error) {
				alert(error);
			}	
			if (selected_folder instanceof FolderItem && selected_folder != project.rootFolder && imported_file instanceof FootageItem) imported_file.parentFolder = selected_folder;
		}
	},

	fio_add_frameio_layer: function(comp, title, comment) {
		var fio_layer = comp.layers.addText("");
		var source_text = fio_layer.property("Source Text").value;
		var animator = fio_layer.property("Text").property("Animators").addProperty("ADBE Text Animator");
		fio_layer.name = title;
		fio_layer.moveToBeginning();
		fio_layer.comment = comment;
		fio_layer.guideLayer = true;
		fio_layer.enabled = true;
		fio_layer.label = 10;
		animator.name = "Frame Animator";
		animator.property("Properties").addProperty("ADBE Text Position 3D").setValueAtTime(0, [comp.width/2, comp.height, 0]);
		
		source_text.justification = ParagraphJustification.CENTER_JUSTIFY;
		source_text.fontSize = 28;
		if (comp.width < 720) source_text.fontSize = 22;
		else if (comp.width > 3000) source_text.fontSize = 30;
		source_text.fillColor = [1, 1, 1];
		source_text.strokeColor = [0, 0, 0];
		source_text.applyStroke = true;
		source_text.strokeOverFill = false;
		source_text.strokeWidth = 2;
		source_text.text = "";
		fio_layer.property("Source Text").setValue(source_text);

		var final_layer = fio_layer.duplicate();
		final_layer.name = "Frame.io ";
		fio_layer.remove();
		return final_layer;
	},

	/// COMMENT & ANNOTATION ACTIONS ///
	fio_remove_emojis: function(str) {
		if (typeof(str) !== "string" || str.constructor !== String) return "";
		var matcher = new RegExp(/\u00a9|\u00ae|[\u2000-\u3300]|\ud83c[\ud000-\udfff]|\ud83d[\ud000-\udfff]|\ud83e[\ud000-\udfff]|&#x[0-9A-Z]+;/g);
		var matches = str.match(matcher);
		var output = str;
		if (!matches) return output;
		for (var i = 0; i < matches.length; i++) {
			emojiCode = matches[i];
			output = output.replace(emojiCode, emojiForCode(emojiCode));
		}

		return output;
	},

	fio_set_comments: function(comments, seq_id, offset) { // Probably delete this
		if (comments.length > 0){
			this.fio_add_comments_to_item(app.project.activeItem, comments, seq_id, offset);
		}
	},

	fio_add_comments_to_item: function(comp, marker_array, seq_id, offset) {
		if (!(comp instanceof CompItem)) return;
		
		var fio_comment_layer = comp.layer("Frame.io ");
		if (fio_comment_layer == null || fio_comment_layer == 'undefined') return;
		fio_comment_layer.locked = false;

		// Keep cache of comments so far to handle multiple comments on the same frame
		var added_comments = {};
	
		// Add markers
		var total_annotations = 1;
		var comp_width = comp.width;
		var comp_height = comp.height;
		var comment = fio_comment_layer.comment;
		fio_comment_layer.remove();
		fio_comment_layer = this.fio_add_frameio_layer(comp, "Frame.io ", comment);
		fio_comment_layer.property("Position").setValue([0, 0, 0]);
			
		// Iterate through all markers
		for (var i = 0; i < marker_array.length; i++) {
			var marker_data = marker_array[i];
			var txt = (marker_data.text == undefined || marker_data.text == "JTNullValue") ? "" : this.fio_remove_emojis(marker_data.text);
			
			var marker_time = (marker_data.time == "JTNullValue" || marker_data.time == null) ? 0.0 : parseFloat(marker_data.time);
			if (offset != null && offset != "" && offset.length > 0) marker_time = Math.round((marker_time + parseFloat(offset)) * comp.frameRate) / comp.frameRate;
			else marker_time = Math.round(marker_time * comp.frameRate) / comp.frameRate;
			
			var marker_user = (marker_data.user == "JTNullValue" || marker_data.user == null) ? "" : marker_data.user;
			var marker_date = (marker_data.created_at == "JTNullValue" || marker_data.created_at == null) ? "" : marker_data.created_at;
			
			// Set the comment value
			if (txt.length > 0) {
				var words_per_line = Math.round(comp_width/100);
				var current_comment_text = marker_user + " - " + marker_date + ":\n" + this.create_multiline_comment(txt, words_per_line);
				var comment_text = current_comment_text;
				if (added_comments[marker_time] != undefined) comment_text = added_comments[marker_time] + "\n\n" + current_comment_text;
				var comment_lines = this.count_lines(comment_text);
				
				// Set the subtitled comment position
				fio_comment_layer.property("Text").property("Animators").property("Frame Animator").property("Properties").property("ADBE Text Position 3D").setValueAtTime(marker_time - (1/comp.frameRate), [comp.width/2, comp.height - (30*comment_lines) - 50, 0]);
				fio_comment_layer.property("Text").property("Animators").property("Frame Animator").property("Properties").property("ADBE Text Position 3D").setValueAtTime(marker_time, [comp.width/2, comp.height - (30*comment_lines) - 50, 0]);
				fio_comment_layer.property("Text").property("Animators").property("Frame Animator").property("Properties").property("ADBE Text Position 3D").setValueAtTime(marker_time + (1/comp.frameRate), [comp.width/2, comp.height - (30*comment_lines) - 50, 0]);

				// Set the subtitled comment text
				fio_comment_layer.property("Source Text").setValueAtTime(marker_time - (1/comp.frameRate), "");
				fio_comment_layer.property("Source Text").setValueAtTime(marker_time, comment_text);
				fio_comment_layer.property("Source Text").setValueAtTime(marker_time + (1/comp.frameRate), "");
				
				added_comments[marker_time] = comment_text;
			}
		
			// Set the marker
			var marker_value = new MarkerValue("");
			fio_comment_layer.property("Marker").setValueAtTime(marker_time, marker_value);
		
			// Do the annotations!
			var annotations = marker_data.annotations;
			if (annotations != null) {
				// different aspect ratio compensation.
				// Assuming that Frame.io annotations are always drawn on a 16:9 canvas.
				// check if landscape or portrait video
				var is_portrait = (comp_width / comp_height) <= 1;
				var draw_width = is_portrait ? Math.round(comp_height * 1.777778) : comp_width;
				var draw_height = is_portrait ? comp_height : Math.round(comp_width / 1.777778);
				var offset_x = Math.round((draw_width - comp_width) / 2);
				var offset_y = Math.round((draw_height - comp_height) / 2);

				// Iterate through each drawing
				for (var drawing_index = 0;  drawing_index < annotations.draw_data.length; drawing_index++) {
					var drawing = annotations.draw_data[drawing_index];
					var vertices = [];

					// Add the vertices to the mask
					switch (drawing.tool) {
						case "pen":
							for (var j = 0; j < drawing.xs.length; j++) 
								vertices.push([drawing.xs[j] * draw_width - offset_x, drawing.ys[j] * draw_height - offset_y]);
							break;
						case "line":
							vertices = [
								[drawing.x1 * draw_width - offset_x, drawing.y1 * draw_height - offset_y],
								[drawing.x2 * draw_width - offset_x, drawing.y2 * draw_height - offset_y]
							];
							break;
						case "rect":
							vertices = [[drawing.ix * draw_width - offset_x, drawing.iy * draw_height - offset_y]];
							if (drawing.ix == drawing.x && drawing.iy != drawing.y) {
								vertices.push([(drawing.ix + drawing.w) * draw_width - offset_x, drawing.iy * draw_height - offset_y]);
								vertices.push([(drawing.ix + drawing.w) * draw_width - offset_x, drawing.y * draw_height - offset_y]);
								vertices.push([drawing.ix * draw_width - offset_x, drawing.y * draw_height - offset_y]);
							}
							else if (drawing.ix != drawing.x && drawing.iy == drawing.y) {
								vertices.push([drawing.ix * draw_width - offset_x, (drawing.iy + drawing.h) * draw_height - offset_y]);
								vertices.push([drawing.x * draw_width - offset_x, (drawing.iy + drawing.h) * draw_height - offset_y]);
								vertices.push([drawing.x * draw_width - offset_x, drawing.iy * draw_height - offset_y]);
							}
							else if (drawing.ix == drawing.x && drawing.iy == drawing.y) {
								vertices.push([drawing.ix * draw_width - offset_x, (drawing.iy + drawing.h) * draw_height - offset_y]);
								vertices.push([(drawing.ix + drawing.w) * draw_width - offset_x, (drawing.iy + drawing.h) * draw_height - offset_y]);
								vertices.push([(drawing.ix + drawing.w) * draw_width - offset_x, drawing.iy * draw_height - offset_y]);
							}
							else {
								vertices.push([drawing.ix * draw_width - offset_x, drawing.y * draw_height - offset_y]);
								vertices.push([drawing.x * draw_width - offset_x, drawing.y * draw_height - offset_y]);
								vertices.push([drawing.x * draw_width - offset_x, drawing.iy * draw_height - offset_y]);
							}	
							break;
						case "arrow":
							vertices = [[drawing.x * draw_width - offset_x, drawing.y * draw_height - offset_y]];
							if ((drawing.w * drawing.h) > 0) {
								vertices.push([( (drawing.x + (0.85 * drawing.w) ) - ( (0.05 * Math.abs(drawing.h)*.5625)) ) * draw_width - offset_x, ( (drawing.y + (0.85 * drawing.h)) + (0.05 * Math.abs(drawing.w)) ) * draw_height - offset_y]);
								vertices.push([( (drawing.x + (0.85 * drawing.w) ) - ( ( 0.15 * Math.abs(drawing.h)*.5625)) ) * draw_width - offset_x, ( (drawing.y + (0.85 * drawing.h)) + (0.15 * Math.abs(drawing.w)) ) * draw_height - offset_y]);
								vertices.push([(drawing.x + drawing.w) * draw_width - offset_x, (drawing.y + drawing.h) * draw_height - offset_y]);
								vertices.push([( (drawing.x + (0.85 * drawing.w) ) + ( ( 0.15 * Math.abs(drawing.h)*.5625)) ) * draw_width - offset_x, ( (drawing.y + (0.85 * drawing.h)) - (0.15 * Math.abs(drawing.w)) ) * draw_height - offset_y]);
								vertices.push([( (drawing.x + (0.85 * drawing.w) ) + ( (0.05 * Math.abs(drawing.h)*.5625)) ) * draw_width - offset_x, ( (drawing.y + (0.85 * drawing.h)) - (0.05 * Math.abs(drawing.w)) ) * draw_height - offset_y]);
							}
							else {
								vertices.push([( (drawing.x + (0.85 * drawing.w) ) - ( (0.05 * Math.abs(drawing.h)*.5625)) ) * draw_width - offset_x, ( (drawing.y + (0.85 * drawing.h)) - (0.05 * Math.abs(drawing.w)) ) * draw_height - offset_y]);
								vertices.push([( (drawing.x + (0.85 * drawing.w) ) - ( ( 0.15 * Math.abs(drawing.h)*.5625)) ) * draw_width - offset_x, ( (drawing.y + (0.85 * drawing.h)) - (0.15 * Math.abs(drawing.w)) ) * draw_height - offset_y]);
								vertices.push([(drawing.x + drawing.w) * draw_width - offset_x, (drawing.y + drawing.h) * draw_height - offset_y]);
								vertices.push([( (drawing.x + (0.85 * drawing.w) ) + ( ( 0.15 * Math.abs(drawing.h)*.5625)) ) * draw_width - offset_x, ( (drawing.y + (0.85 * drawing.h)) + (0.15 * Math.abs(drawing.w)) ) * draw_height - offset_y]);
								vertices.push([( (drawing.x + (0.85 * drawing.w) ) + ( (0.05 * Math.abs(drawing.h)*.5625)) ) * draw_width - offset_x, ( (drawing.y + (0.85 * drawing.h)) + (0.05 * Math.abs(drawing.w)) ) * draw_height - offset_y]);
							}	
							break;
						default:
							return;
					}
				
					// Create the new mask object
					var color = this.hex_to_RGB(drawing.color);
					var newMask = fio_comment_layer.Masks.addProperty("Mask");
					var myMaskShape = newMask.property("maskShape");
					var myShape = myMaskShape.value;
					myShape.closed = (drawing.tool == "rect" || drawing.tool == "arrow") ? true : false;
					newMask.inverted = true;
					newMask.name = this.shorten_comment(txt, 30);
					newMask.color = color;
				
					// Set the mask shape to new shape
					myShape.vertices = vertices;
					myMaskShape.setValue(myShape);
					
					// Set up the stroke
					var myStroke = fio_comment_layer.property("Effects").addProperty("Stroke");
					myStroke.property("Path").setValue(total_annotations);
					myStroke.property("Color").setValue(color);
					myStroke.property("Brush Hardness").setValue(0.94);
					myStroke.property("Brush Size").setValue(5.0);
					myStroke.property("Paint Style").setValue(1);
					myStroke.property("Opacity").setValueAtTime(marker_time - (1/comp.frameRate), 0);
					myStroke.property("Opacity").setValueAtTime(marker_time, 1);
					myStroke.property("Opacity").setValueAtTime(marker_time +  (1/comp.frameRate), 0);
					myStroke.name = this.shorten_comment(txt, 30);
				
					// If arrow, set the fill
					if (drawing.tool == "arrow") {
						var myFill = fio_comment_layer.property("Effects").addProperty("Fill");
						myFill.property("Fill Mask").setValue(total_annotations);
						myFill.property("Color").setValue(color);
						myFill.property("Opacity").setValueAtTime(marker_time - (1/comp.frameRate), 0);
						myFill.property("Opacity").setValueAtTime(marker_time, 1);
						myFill.property("Opacity").setValueAtTime(marker_time +  (1/comp.frameRate), 0);
						myFill.name = this.shorten_comment(txt, 30);
					}
					total_annotations++;
				}	
			}
		}
		var final_layer = fio_comment_layer.duplicate();
		final_layer.name = "Frame.io ";
		fio_comment_layer.remove();
	},

	////////// NEW RENDERING ACTIONS ////////

	fio_get_output_module_templates: function() {
		var activeComp = app.project.activeItem;
		if (!(activeComp instanceof CompItem)) return null;
		var tempRQItem = app.project.renderQueue.items.add(activeComp);
		var allTemplates = tempRQItem.outputModule(1).templates;

		// Filter functionality broken in some versions, so use naive implementation
		var templates = [];
		for (var i = 0; i < allTemplates.length; i++) {
			var currentTemplate = allTemplates[i];
			if (currentTemplate.indexOf("_HIDDEN") === -1 && currentTemplate.indexOf("Sequence") === -1 && currentTemplate.indexOf("Photoshop") === -1) {
				templates.push(currentTemplate);
			}
		}
		activeComp.openInViewer();
		tempRQItem.remove();
		return JSON.stringify(templates);
	},

	fio_get_render_setting_templates: function() {
		var activeComp = app.project.activeItem;
		if (!(activeComp instanceof CompItem)) return null;
		var tempRQItem = app.project.renderQueue.items.add(activeComp);
		var renderSettingTemplates = tempRQItem.templates;

		activeComp.openInViewer();
		tempRQItem.remove();
		return JSON.stringify(renderSettingTemplates);
	},

	fio_generate_aerender_command_for_comp: function(comp, projectFile, rsTemplateName, outputModuleName, outputPath, renderRange) {
		var workAreaStart = comp.workAreaStart + comp.displayStartTime;
		var startTime = renderRange == "ENCODE_ENTIRE" ? comp.displayStartTime : workAreaStart;
		var startFrame = Math.round(startTime / comp.frameDuration);
		var endTime = renderRange == "ENCODE_ENTIRE" ? comp.duration + comp.displayStartTime : workAreaStart + comp.workAreaDuration;
		var endFrame = Math.round(endTime * comp.frameRate) - 1;
		var totalFrames = endFrame - startFrame + 1;
		var aePath = new Folder(Folder.appPackage);
		var aerenderPath = isMac ? aePath.parent.fsName + "/aerender" : aePath.parent.fsName + "\\Support Files\\aerender.exe";
		var outputModuleTemplate = outputModuleName || 'Lossless';
		var offset = renderRange == "ENCODE_ENTIRE" ? 0 : comp.workAreaStart;
		var fileRefID = null;
		var uploaded = null;
		var frameioLayer = comp.layer("Frame.io ");

		if (frameioLayer != null) {
			var comp_comment = JSON.parse(frameioLayer.comment);
			fileRefID = comp_comment["file_ref_id"];
			try {
				var all_comps_metadata = JSON.parse(decodeURIComponent(this.fio_get_composition_metadata(2)));
				uploaded = all_comps_metadata[comp.id]["uploaded"];
			} catch (error) {
				uploaded = 0;
			}
		};

		var args = [
			'-s', String(startFrame),
			'-e', String(endFrame),
			'-comp', comp.name,
			'-project', projectFile,
			'-OMtemplate', outputModuleTemplate,
			'-output', outputPath
		];
		if (rsTemplateName !== 'RQ_DEFAULT') args.push('-RStemplate', rsTemplateName);

		return {
			binary: aerenderPath,
			args: args,
			comp_id: comp.id,
			file_path: outputPath,
			file_ref_id: fileRefID,
			offset: offset,
			output_module: outputModuleTemplate,
			render_type: rsTemplateName === "RQ_DEFAULT" ? "queued_comps" : "active_comp",
			temp_project_path: projectFile,
			total_frames: totalFrames,
			uploaded: uploaded
		};
	},

	fio_generate_active_comp_aerender_command: function(renderSettingsObject) {
		app.project.save();
		var projectFile = app.project.file;
		if (!projectFile) { return "unsaved" }

		var comp = app.project.activeItem;
		if (!(comp instanceof CompItem)) return undefined;

		var outputModuleName = renderSettingsObject.preset_path;
		var outputPathSetting = renderSettingsObject.render_path;
		var tempProjectDirectory = renderSettingsObject.temp_project_path;
		var renderSettingName = renderSettingsObject.render_setting;
		var renderRange = renderSettingsObject.render_range;

		var tempRenderID = this.get_alpha_num_uid(6);
		var outputPath = outputPathSetting == 'PROJECT_DIRECTORY' ? projectFile.parent.fsName + sep + tempRenderID : outputPathSetting + sep + tempRenderID;
		var tempProjectPath = this.fio_generate_temp_project_for_render(tempProjectDirectory);

		var command = this.fio_generate_aerender_command_for_comp(comp, tempProjectPath, renderSettingName, outputModuleName, outputPath, renderRange);
		command.temp_render_id = tempRenderID;
		return JSON.stringify(command);
	},

	fio_generate_temp_project_for_render: function(projectPath) {
		var tempProjectID = this.get_alpha_num_uid(6);
		var tempProjectPath = projectPath + sep + tempProjectID + ".aep";
		var tempProject = File(tempProjectPath);
		app.project.file.copy(tempProject);
		return tempProjectPath;
	},

	fio_generate_render_queue_aerender_commands: function(tempProjectDirectory) {
		app.project.save();
		var render_queue = app.project.renderQueue;
		var commands = [];

		// Iterate through every render queue item and generate a render for each of its associated output modules
		for (var i = 1; i <= render_queue.numItems; i++) {
			var rq_item = render_queue.item(i);
			var comp = rq_item.comp;
			if (!rq_item || rq_item.status !== RQItemStatus.QUEUED) continue;
			for (var outputModuleIndex = 1; outputModuleIndex <= rq_item.outputModules.length; outputModuleIndex++) {
				var outputModule = rq_item.outputModules[outputModuleIndex];
				var outputModuleName = outputModule.name;
				var fileName = outputModule.file.name;
				var outputPath = outputModule.file.fsName;
				var tempProjectPath = this.fio_generate_temp_project_for_render(decodeURIComponent(tempProjectDirectory));
				if (fileName.indexOf('.psd') != -1 || fileName.indexOf('.tif') != -1 || fileName.indexOf('.png') != -1 || fileName.indexOf('.tga') != -1) continue;
				var command = this.fio_generate_aerender_command_for_comp(comp, tempProjectPath, 'RQ_DEFAULT', outputModuleName, outputPath, "WORK_AREA");
				command.file_name = decodeURIComponent(fileName);
				commands.push(command);
			}
		}

		return JSON.stringify(commands);
	},

	/////////// METADATA ACTIONS ////////////
	fio_set_comp_metadata_properties: function(comp, file_ref_id, comp_id, offset, sync, uploaded) { // NEEDS TO BE CLEANED UP!
		var comp_item = comp;
		if (!(comp_item instanceof CompItem)) {
			try {
				comp_item = app.project.itemByID(parseInt(comp_id));
			} catch (error) {
				return undefined;
			}
		}	
		var the_offset = ((offset == null || offset == undefined) ? "0.0" : offset.toString());
		var the_sync = ((sync == null || sync == undefined) ? "0" : sync.toString());
		var is_uploaded = ((uploaded == null || uploaded == undefined) ? "0" : uploaded.toString());
		var file_ref_comment = '{"file_ref_id": "' + file_ref_id + '", "uploaded": "' + is_uploaded + '"}';
		
		if (comp_item.layer("Frame.io ") != null) {
			comp_item.layer("Frame.io ").locked = false;
			try { // Try to parse the layer's personal metadata object
				var all_comps_metadata = JSON.parse(decodeURIComponent(this.fio_get_composition_metadata(2)));
				var comp_file_ref_id = all_comps_metadata[comp_id]["file_ref_id"];
				is_uploaded = parseInt(all_comps_metadata[comp_id]["uploaded"]) ? "1" : is_uploaded;
			} catch (error) {
				var comp_file_ref_id = JSON.parse(comp_item.layer("Frame.io ").comment);
				comp_file_ref_id = comp_file_ref_id["file_ref_id"];
				is_uploaded = is_uploaded;
			}
		
			try { // Try to retrieve and update the metadata for this comp's file_ref_id
				var metadata = JSON.parse(decodeURIComponent(this.fio_get_composition_metadata(comp_file_ref_id)));
				var versions = metadata["versions"].split(',');
				for (version in versions) {
					if (versions[version] == file_ref_id) break;
					if (version == (versions.length - 1)) metadata["versions"] += ',' + file_ref_id;
				}	
				metadata["file_ref_id"] = file_ref_id;
				metadata["name"] = comp_item.name;
				metadata["seq_id"] = comp_item.id.toString();
				metadata["sync"] = the_sync;
				metadata["offset"] = the_offset;
				metadata["uploaded"] = is_uploaded;
				file_ref_comment = '{"file_ref_id": "' + file_ref_id + '", "uploaded": "' + is_uploaded + '"}'
			} catch (error) { // Couldn't parse metadata, so make a new object
				comp_item.layer("Frame.io ").comment = '{"file_ref_id":"' + file_ref_id + '"}';
				this.fio_create_metadata_object(file_ref_id, comp_item.name, comp_item.id, the_sync, the_offset, is_uploaded);
				return undefined;
			}
			
			try { // Try to write updated metadata to packet!
				comp_item.layer("Frame.io ").comment = '{"file_ref_id":"' + file_ref_id + '"}';
				this.fio_write_metadata_to_packet(file_ref_id, metadata, comp_id, JSON.parse(file_ref_comment));
				$._fio_index[file_ref_id] = metadata;
			} catch (error) {
				return error;
			}
		}
	
		// IF comp doesn't have a File Ref layer, create one!
		else {
			this.fio_add_frameio_layer(comp_item, "Frame.io ", '{"file_ref_id":"' + file_ref_id + '"}');
			this.fio_create_metadata_object(file_ref_id, comp_item.name, comp_item.id, the_sync, the_offset, is_uploaded);
		}
	},

	fio_create_metadata_object: function(file_ref_id, comp_name, comp_id, sync, offset, uploaded) { // Creates the initial file_ref tag for the xmpPacket
		if (ExternalObject.AdobeXMPScript == undefined) ExternalObject.AdobeXMPScript = new ExternalObject('lib:AdobeXMPScript');
		var xmp_packet = new XMPMeta(app.project.xmpPacket);
		var schemaNS = XMPMeta.getNamespaceURI("xmp");
		var metadata = xmp_packet.getProperty(schemaNS, "xmp:FileRefs");
		var all_comps_metadata = xmp_packet.getProperty(schemaNS, "xmp:FIOCompositions");
		var comp_metadata_object = JSON.parse('{"file_ref_id":' + '"' + file_ref_id + '",' + '"uploaded":' + '"' + uploaded + '"}');
			
		var object = '{"file_ref_id": "' + file_ref_id + '", ';
		object += '"name": "' + comp_name + '", ';
		object += '"seq_id": "' + comp_id + '", ';
		object += '"versions": ' + '"' + file_ref_id + '", ';
		object += '"sync": "' + sync + '", ';
		object += '"offset": "' + offset + '", ';
		object += '"uploaded": "' + uploaded + '"';
		object += '}';
		object = JSON.parse(object);
		
		if (metadata != undefined && metadata != null) metadata = JSON.parse(metadata.toString());
		else metadata = {};
		if (all_comps_metadata != undefined && all_comps_metadata != null) all_comps_metadata = JSON.parse(all_comps_metadata.toString());
		else all_comps_metadata = {};
		
		metadata[file_ref_id] = object;
		all_comps_metadata[comp_id] = comp_metadata_object;
		xmp_packet.setProperty(schemaNS, "xmp:FileRefs", JSON.stringify(metadata));
		xmp_packet.setProperty(schemaNS, "xmp:FIOCompositions", JSON.stringify(all_comps_metadata));
		app.project.xmpPacket = xmp_packet.serialize();
	},	

	fio_get_composition_metadata: function(file_ref_id) { // Retrieves comp metadata from the xmpPacket
		if (file_ref_id in $._fio_index) return encodeURIComponent(JSON.stringify($._fio_index[file_ref_id]));

		if (ExternalObject.AdobeXMPScript == undefined) ExternalObject.AdobeXMPScript = new ExternalObject('lib:AdobeXMPScript');
		var xmp_packet = new XMPMeta(app.project.xmpPacket);
		var schemaNS = XMPMeta.getNamespaceURI("xmp");
		var all_metadata = xmp_packet.getProperty(schemaNS, "xmp:FileRefs");
		var all_comps_metadata = xmp_packet.getProperty(schemaNS, "xmp:FIOCompositions");
		if (all_metadata != undefined && all_metadata != null) {
			try {
				all_metadata = JSON.parse(all_metadata.toString());
				all_comps_metadata = JSON.parse(all_comps_metadata.toString());
				if (file_ref_id == 1) return encodeURIComponent(JSON.stringify(all_metadata));
				if (file_ref_id == 2) return encodeURIComponent(JSON.stringify(all_comps_metadata));
				return encodeURIComponent(JSON.stringify(all_metadata[file_ref_id]));
			} catch (error) {
				alert(error);
				return undefined;
			}
		}
		return undefined;
	},

	fio_write_metadata_to_packet: function(file_ref_id, metadata, comp_id, comp_comment) { // Writes comp metadata in the xmpPacket
		if (ExternalObject.AdobeXMPScript == undefined) ExternalObject.AdobeXMPScript = new ExternalObject('lib:AdobeXMPScript');
		var xmp_packet = new XMPMeta(app.project.xmpPacket);
		var schemaNS = XMPMeta.getNamespaceURI("xmp");
		try {
			var all_metadata = JSON.parse(xmp_packet.getProperty(schemaNS, "xmp:FileRefs").toString());
			var all_comps_metadata = JSON.parse(xmp_packet.getProperty(schemaNS, "xmp:FIOCompositions").toString());
			all_metadata[file_ref_id] = metadata;
			all_comps_metadata[comp_id] = comp_comment;
			if (file_ref_id == 0) {
				all_metadata = metadata;
				all_comps_metadata = comp_comment;
			}
			xmp_packet.setProperty(schemaNS, "xmp:FileRefs", JSON.stringify(all_metadata));
			xmp_packet.setProperty(schemaNS, "xmp:FIOCompositions", JSON.stringify(all_comps_metadata));
			app.project.xmpPacket = xmp_packet.serialize();
		} catch (error) {
			return error;
		}
	},

	fio_delete_version: function(file_ref_id) {
		var all_metadata = JSON.parse(decodeURIComponent(this.fio_get_composition_metadata(1)));
		var all_comps_metadata = JSON.parse(decodeURIComponent(this.fio_get_composition_metadata(2)));
		for (file_ref in all_metadata) {
			var comp_id = all_metadata[file_ref]["seq_id"];
			var versions = all_metadata[file_ref]["versions"] ? all_metadata[file_ref]["versions"].split(',') : "";
			var version_index = -1;
			for (version in versions) {
				if (versions[version] == file_ref_id) {
					version_index = version;
					break;
				}
			}
			
			try {
				var comp_item = app.project.itemByID(parseInt(comp_id));
			} catch (error) {
				version_index = -1;
				delete all_comps_metadata[comp_id];
			}
			
			// Delete the version!
			if (version_index != -1) { // File ref object has this version
				versions.splice(version_index, 1);
				if (comp_item.layer("Frame.io ") != null) {
					comp_item.layer("Frame.io ").locked = false;
					if (versions.length > 0) {
						var new_file_ref_id = versions[versions.length - 1]; // Set comp file ref to one version down
						all_comps_metadata[comp_id]["file_ref_id"] = new_file_ref_id; 
						all_comps_metadata[comp_id]["uploaded"] = all_metadata[new_file_ref_id]["uploaded"];
						comp_item.layer("Frame.io ").comment = '{"file_ref_id":"' + new_file_ref_id + '"}';
					}	
					else if (versions.length == 0 && file_ref_id == all_comps_metadata[comp_id]["file_ref_id"]) {
						comp_item.layer("Frame.io ").remove();
						delete all_comps_metadata[comp_id];
						delete $._fio_index[comp_id];
					}
				}
				versions = versions.join(',');
				all_metadata[file_ref]["versions"] = versions; // Remove the version in the file ref object
			}
		}
		delete all_metadata[file_ref_id];
		this.fio_write_metadata_to_packet(0, all_metadata, 0, all_comps_metadata);
		return "delete success";
	},

	fio_get_active_sequence_property: function(prop) {
		var active_comp = app.project.activeItem;
		if (active_comp instanceof CompItem) { 
			switch (prop) {
				case 'sequenceID':
					return active_comp.id;
					break;
				case 'timebase':
					return active_comp.frameRate;
					break;
				case 'name':
					return active_comp.name;
					break;
				default:
					return undefined;
			}
		}
		return undefined;
	},

	fio_get_active_rq_item_properties: function() {
		var render_queue = app.project.renderQueue;
		var active_comp = 0;
		for (var i = 1; i <= render_queue.numItems; i++) {
			if (render_queue.items[i].status == RQItemStatus.QUEUED) { active_comp = render_queue.items[i].comp }
		}
	
		if (active_comp == 0) return 0;
			
		var comp_id = active_comp.id;
		var str = '{';
		str += '"comp_id":"' + comp_id + '",';
		str += '"comp_name":"' + encodeURIComponent(active_comp.name) + '"';
		str += '}';
		
		return encodeURIComponent(str);
	},

	fio_get_active_composition_properties: function() {
		var active_comp = app.project.activeItem;
		if (!(active_comp instanceof CompItem)) return;
			
		var comp_id = active_comp.id;
		var str = '{';
		str += '"seq_id":"' + comp_id + '",';
		str += '"seq_name":"' + encodeURIComponent(active_comp.name) + '"';
		str += '}';
		
		return encodeURIComponent(str);
	},

	fio_mark_composition_as_uploaded: function(comp_id, offset, file_ref_id) {
		var comp_item = app.project.itemByID(parseInt(comp_id));
		if (!(comp_item instanceof CompItem)) return undefined;
		
		this.fio_set_comp_metadata_properties(comp_item, file_ref_id, comp_id, offset, "1", "1");
		var data = '"' + this.fio_get_composition_metadata(file_ref_id) + '"';

		this.fio_dispatch_sync_event({data: data, type: "end"});
	},

	/////////// LINKING ACTIONS ////////////
	fio_set_composition_sync: function(file_ref_id, comp_id, offset, sync) {
		var comp_item = app.project.itemByID(parseInt(comp_id));
		if ((!(comp_item instanceof CompItem)) || (comp_item.layer("Frame.io ") == null)) return undefined;
		try {
			this.fio_set_comp_metadata_properties(comp_item, file_ref_id, comp_id, offset, sync, "0");
			return 1;
		} catch (error) {
			return undefined;
		}
	},

	fio_move_sequence_playhead: function(comp_id, time) {
		var active_comp = app.project.activeItem;
		if (!(active_comp instanceof CompItem) || comp_id != active_comp.id) return;
		var newTime = Math.floor(time * active_comp.frameRate) / active_comp.frameRate;
		active_comp.time = (time >= 0) ? newTime : 0;
	},

	fio_move_active_sequence_playhead_to_frame: function(frame) {
		var active_comp = app.project.activeItem;
		if (!(active_comp instanceof CompItem) || typeof(frame) !== 'number') return undefined;
		var frame_rate = active_comp.frameRate;
		active_comp.time = (frame >= 0) ? frame / frame_rate : 0;
	},

	fio_open_sequence_with_playhead_time: function(comp_id, file_ref_id, offset, time) {
		try {
			var comp_item = app.project.itemByID(parseInt(comp_id));
		} catch (error) {
			this.fio_delete_version(file_ref_id);
			if (app.project.file == null) this.fio_dispatch_sync_event({data: '"undefined"', type: "end"});
			return false;
		}
		
		if (comp_item instanceof CompItem) {
			if (comp_item.openInViewer()) {
				comp_item.time = Math.abs(offset) + time;
				return 1;
			}
			return undefined;
		}
	},

	fio_link_file_ref_to_active_sequence: function(file_ref_id, offset_frames, player_time) {
		var active_comp = app.project.activeItem;
		if (active_comp instanceof CompItem) {
			var comp_id = active_comp.id;
			var offset = (offset_frames / active_comp.frameRate) - player_time
			
			this.fio_set_comp_metadata_properties(active_comp, file_ref_id, comp_id, offset, "1");
			return this.fio_get_composition_metadata(file_ref_id);
		}
	},

	fio_remove_file_ref_from_composition: function(comp_id, file_ref_id) {
		var old_comp = app.project.itemByID(parseInt(comp_id));
		if (!(old_comp instanceof CompItem)) return undefined;
		if (old_comp.layer("Frame.io ") != null) {
			try {
				var comment = JSON.parse(old_comp.layer("Frame.io ").comment);
				if (comment["uploaded"] == "0") {
					old_comp.layer("Frame.io ").locked = false;
					old_comp.layer("Frame.io ").remove();
					return 1;
				}
			} catch (error) {
				return undefined;
			}
		}
	},
	
	/////////// BIN ACTIONS //////////////
	fio_get_bins_at_root: function() {
		var num = app.project.rootFolder.numItems;
		if (num == 0) return "";
		var result = ['{"address":"root","name_encoded":"' + encodeURIComponent("PROJECT ROOT") + '"}'];
		for (var i = 1; i <= num; i++){
			var item = app.project.rootFolder.items[i];
			if (item instanceof FolderItem){
				var obj = '{"address":"root:' + i.toString() + '","name_encoded":"' + encodeURIComponent(item.name) + '"}';
				result.push(obj);
			}
		}
		return '['+result.join(",")+']'; // stringify Array
	},

	fio_get_contents_of_bin: function(address) { // See if this can be shortened
		var biny;
		if (address === "root") biny  = app.project.rootFolder;
		else biny = app.project.rootFolder.items[parseInt(address.split(":")[1])];
		if (biny == undefined || biny == null) return;
		var result = [];
		var traverse = function (proj_item, address_idx){
			var UIDs = [];
			var len = proj_item.numItems;
			for (var u = 1; u <= len; u++) UIDs.push(this.get_alpha_num_uid(6));
			for (var i = 1; i <= len; i++){
				var item = proj_item.items[i];
				if (!item) continue;
				var current_address = address_idx+':'+i.toString();
				if (item.typeName == "Footage" && item.file != null){
					var media_path = item.file.fsName;
					if (media_path.length < 2) continue; // discard generated clip
					var obj = '{';
					obj += '"type":"file",';
					obj += '"path":"'+encodeURIComponent(media_path)+'",';
					obj += '"address":"'+current_address+'",';
					obj += '"parent_bin_name":"'+encodeURIComponent(proj_item.name)+'",';
					obj += '"parent_bin_address":"'+address_idx+'"';
					obj += '}';
					result.push(obj);
				}
				if (item instanceof FolderItem){
					var obj = '{';
					obj += '"type":"bin",';
					obj += '"address":"'+current_address+'",';
					obj += '"name":"'+encodeURIComponent(item.name)+'",';
					obj += '"parent_bin_name":"'+encodeURIComponent(proj_item.name)+'",';
					obj += '"parent_bin_address":"'+address_idx+'"';
					obj += '}';
					result.push(obj);
					traverse(item, current_address);
				}
			}
		}
		var root_bin = '{';
		root_bin += '"type":"bin",';
		root_bin += '"address":"'+address+'",';
		root_bin += '"name":"'+encodeURIComponent(biny.name)+'"';
		root_bin += '}';
		result.push(root_bin);
		traverse(biny, address);
		return '['+result.join(",")+']'; // stringify Array
	},
	//////////// INDEXING /////////////
	fio_index_composition_items: function() {
		try {
			var file_refs = this.fio_get_composition_metadata(1);
			if (file_refs) $._fio_index = JSON.parse(decodeURIComponent(file_refs));
			return file_refs;
		} catch (error) {
			return undefined;
		}	
	},

	fio_dispatch_sync_event: function(event) {
		// event -> {data: (String), type: ("progress" | "end" | "error")}
		var eoName = "lib:\PlugPlugExternalObject.dll";
		if (isMac) eoName = "lib:\PlugPlugExternalObject";
		var mylib 	 = new ExternalObject(eoName);
		var eventObj = new CSXSEvent();
		eventObj.type = "frameio.events.sync";
		eventObj.data = '{"type": "' + event.type + '", "data": ' + event.data + '}';
		eventObj.dispatch();
		return "";
	},
};

// FOR INTERNAL USE ONLY
var reset_xmp = function() {
		ExternalObject.AdobeXMPScript = new ExternalObject('lib:AdobeXMPScript');
		var xmp_packet = new XMPMeta(app.project.xmpPacket);
		var schemaNS = XMPMeta.getNamespaceURI("xmp");
		xmp_packet.deleteProperty(schemaNS, "xmp:FileRefs");
		xmp_packet.deleteProperty(schemaNS, "xmp:FIOCompositions");
		app.project.xmpPacket = xmp_packet.serialize();
}

var get_xmp = function() {
		ExternalObject.AdobeXMPScript = new ExternalObject('lib:AdobeXMPScript');
		var xmp_packet = new XMPMeta(app.project.xmpPacket);
		var schemaNS = XMPMeta.getNamespaceURI("xmp");
		var file_refs = xmp_packet.getProperty(schemaNS, "xmp:FileRefs").toString();
		var compositions = xmp_packet.getProperty(schemaNS, "xmp:FIOCompositions").toString();
		return "FILE REFS: " + file_refs + '\nCOMPOSITIONS: ' + compositions;
}

var get_index = function() {
	return JSON.stringify($._fio_index);
}