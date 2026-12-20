var isMac = Folder.fs === 'Macintosh';

// stores ongoing renderjobs and their data
$._fio_PPRO_encoder_jobs = {};

$._fio_PPRO = {
	_fio_get_XMPMeta_for_projItem: function (projItem, type) {
		if (projItem === undefined || projItem == null) return undefined;
		if (ExternalObject.AdobeXMPScript === undefined) {
			ExternalObject.AdobeXMPScript = new ExternalObject('lib:AdobeXMPScript');
			if (ExternalObject.AdobeXMPScript === undefined) return undefined;
		}
		var xmp_blob;
		if (type == "project") xmp_blob = projItem.getProjectMetadata();
		else xmp_blob = projItem.getXMPMetadata();
		return new XMPMeta(xmp_blob);
	},

	fio_get_xmp_data: function(proj_item){
		var xmp = this._fio_get_XMPMeta_for_projItem(proj_item);
		if (xmp === undefined) return;

		var result = {};
		if (xmp.doesPropertyExist(XMPConst.NS_XML, "versionIDs")){
			var vnum = xmp.countArrayItems(XMPConst.NS_XML, "versionIDs");
			var versions = [];
			for (var v = 1; v <= vnum; v++) versions.push( xmp.getArrayItem(XMPConst.NS_XML, "versionIDs", v));
			result.versions = versions.join(",");
		}

		if (xmp.doesPropertyExist(XMPConst.NS_XML, "file_refs")){
			var num = xmp.countArrayItems(XMPConst.NS_XML, "file_refs");
			var file_ref_array = [];
			for (var i = 1; i <= num; i++){
				var file_ref_id = xmp.getArrayItem(XMPConst.NS_XML, "file_refs", i);
				var prefix = "fr_"
				if (xmp.doesPropertyExist(XMPConst.NS_XML, prefix+file_ref_id))
					file_ref_array.push(xmp.getProperty(XMPConst.NS_XML, prefix+file_ref_id));
			}
			result.file_refs = file_ref_array.join(",");
		}
		return result;
	},

	fio_set_xmp_data: function(args) {
		// args -> proj_item, file_ref_id
		if (!args.item || !args.file_ref_id) return;
		var xmp = this._fio_get_XMPMeta_for_projItem(args.item);
		if (xmp === undefined) return;
		var file_ref_id_exists = false;
		if (xmp.doesPropertyExist(XMPConst.NS_XML, "versionIDs")) {
			var num = xmp.countArrayItems(XMPConst.NS_XML, "versionIDs");
			for (var i = 1; i <= num; i++){
				if (xmp.getArrayItem(XMPConst.NS_XML, "versionIDs", i) == args.file_ref_id) {
					file_ref_id_exists = true;
					break;
				}
			}
		}
		if (!file_ref_id_exists) {
			xmp.appendArrayItem(XMPConst.NS_XML, "versionIDs", args.file_ref_id, 0, XMPConst.ARRAY_IS_ORDERED);
			var xmp_as_str = xmp.serialize();   // either way, serialize and write XMP.
			args.item.setXMPMetadata(xmp_as_str);
		}
	},

	fio_import_file: function(file_id, file_path, file_comments) {
		if (!app.project) return "fio_import_file: No app.project";

		// file_path = decodeURIComponent(file_path);
		// get the current number of project items
		var len = app.project.rootItem.children.numItems;
		var app_version = this.fio_get_app_version();
		app.project.rootItem.select(); // select the root bin
		if (app_version >= 100300) {
			app.project.importFiles([file_path], 
									1, // suppress warnings 
									app.project.rootItem, // targetBin
									0); // import as numbered stills
		} else app.project.importFiles([file_path]);

		if (app.project.rootItem.children.numItems == len)
			return "fio_import_file: rootItem.children count has NOT increased";

		// set markers
		var newItem = app.project.rootItem.children[len];
		if (newItem && file_comments.length > 0) {
			var result = this._fio_add_comments_to_item(newItem, file_comments, false);
			if (result.error) return "fio_import_file: Failed to create markers for "+file_comments.length.toString()+" comments. Error: "+result.error;
		}
		return "";
	},

	_fio_get_item_at_address: function(address, project) {
		// address is a string like "root:1:2"
		// this means -> app.project.rootItem.children[1].children[2]

		if (address.length < 1) return undefined;
		if (!project) project = app.project;
		var addressParts = address.split(":");
		var currentItem;
		for (var i = 0, len = addressParts.length; i < len ; i++) {
			var addressPart = addressParts[i];
			currentItem = addressPart === "root" ? project.rootItem : currentItem.children[parseInt(addressPart)];
		};
		return currentItem;
	},

	fio_basic_emojis: {'&#x1F60A' : ':)', '&#x1F603' : ':D', '&#x1F609' : ';)', '&#x1F499' : '<3', '&#x1F49A' : '<3',
						'&#x1F49B' : '<3', '&#x1F49C' : '<3', '&#x1F494' : '</3', '&#x1F606' : 'XD','&#x1F60E' : '8)',
						'&#x1F610' : ':|', '&#x1F62E' : ':0', '&#x1F615' : ':/', '&#x1F600' : ':D', '&#x1F61F' : ':(', 
						'&#x1F620' : '>:(', '&#x1F621' : '>:(', '&#x1F622' : ':,(', '&#x1F625' : ':\'('
	},

	fio_remove_emojis: function(str) {
		var emoji_index = str.indexOf('&#x');
		if (emoji_index == -1) return str;
		else {
			var emoji = this.fio_basic_emojis[str.substring(emoji_index, emoji_index + 8)];
			if (emoji == null) emoji = "";
			var new_string = str.substring(0, emoji_index) + emoji + str.substring(emoji_index + 9, str.length);
			return this.fio_remove_emojis(new_string);
		}
	},

	_fio_add_comments_to_item: function (proj_item, marker_array, offset, use_frontend_id) {
		if (proj_item == null || typeof proj_item == undefined) return {error: "Undefined projectItem at _fio_add_comments_to_item"};;
		if (proj_item.type == ProjectItemType.CLIP || proj_item.type == ProjectItemType.FILE) {
			var markers = proj_item.getMarkers(); // create Markercollection
			if (!markers) return {error: "Empty markers object at _fio_add_comments_to_item"};
			// remove markers with Frame.io IDs
			var available_markers_obj = {};
			if (markers.numMarkers > 0){
				var ma = markers.getFirstMarker();
				while (ma != undefined){
					// check for ID occurences
					var test = ma.name.match(/\[#(.*?)\]/);
					if (test != null && test.length > 0) {
						available_markers_obj[test[1]] = ma; // store the marker with the id as prop
					}
					ma = markers.getNextMarker(ma);
				}
			}

			// add markers
			var offsetFloat = parseFloat(offset);
			for (var i = 0; i < marker_array.length; i++) {
				var marker_data = marker_array[i];

				// delete marker if it already exists
				var new_marker = null;
				if (use_frontend_id && marker_data.frontend_id in available_markers_obj) {
					new_marker = available_markers_obj[marker_data.frontend_id];
				} 
				else if (marker_data.id in available_markers_obj) {
					new_marker = available_markers_obj[marker_data.id];
				} else {
					// create a new marker
					var marker_time = marker_data.time == "JTNullValue" || marker_data.time == null ? 0.0 : parseFloat(marker_data.time);
					if (!isNaN(offsetFloat)) marker_time = marker_time + offsetFloat;	
					new_marker = markers.createMarker(marker_time);
					new_marker.end = marker_time + marker_data.duration;
				}

				new_marker.name = marker_data.user+" [#"+marker_data.id+"]";

				var text = (marker_data.text == undefined || marker_data.text == "JTNullValue") ? "" : this.fio_remove_emojis(marker_data.text);
				var comment_text = text+"\n["+marker_data.created_at+"]";

				// replies
				if(marker_data.replies.length > 0) {
					for (var r = 0; r < marker_data.replies.length; r++) {
						reply = marker_data.replies[r];
						comment_text += "\n\n"+reply.text+"\n[Re: "+reply.user+" - "+reply.created_at+"]";
					};
				}
				// set marker comment
				new_marker.comments = comment_text;
			}
			return true;
		}
		return {error: "wrong projItem type: "+proj_item.type+" at _fio_add_comments_to_item"};
	},

	fio_set_comments: function(comments, seq_id, offset, use_frontend_id) {
		var sequence = $._fio_PPRO._fio_get_sequence_by_id(seq_id);
		if (!sequence || !sequence.projectItem) return "fio_set_comments: Found no sequence with ID: "+seq_id;

		if (comments.length < 1) return "fio_set_comments: comments.length < 1";
		var result = this._fio_add_comments_to_item(sequence.projectItem, comments, offset, use_frontend_id);
		if (result.error) return "fio_set_comments: Failed to create markers for "+comments.length.toString()+" comments. Error: "+result.error;
		return "";
	},

	fio_get_active_sequence_properties: function (){
		var sequence = app.project.activeSequence;
		if (!sequence || !sequence.projectItem)
			return JSON.stringify({error: "Failed to load the active sequence"});

		var data = this.fio_get_xmp_data(sequence.projectItem) || {};
		var payload = {
			file_refs: data.file_refs,
			project_id: app.project.documentID,
			seq_id: sequence.sequenceID,
			seq_name: sequence.name,
			versions: data.versions,
		};
		this._fio_dispatch_sync_event({data: payload, type: "item"});
		this._fio_dispatch_sync_event({data: "1", type: "end"});
		return JSON.stringify(payload);
	},

	fio_get_active_sequence_range: function(rangeKey) {
		if (typeof(rangeKey) !== 'number') { rangeKey = app.encoder.ENCODE_ENTIRE; }
		var sequence = app.project.activeSequence;
		if (typeof(sequence) !== 'object') { return {start: 0.0, end: 400000}; }
	
		// range in seconds
		var sequenceIn = sequence.getInPoint();
		var sequenceOut = sequence.getOutPoint();
	
		if (rangeKey === app.encoder.ENCODE_WORKAREA) {
			app.enableQE();
			var qeSequence = qe.project.getActiveSequence();
			if (qeSequence) {
				sequenceIn = qeSequence.workInPoint.secs;
				sequenceOut = qeSequence.workOutPoint.secs;
			}
		}
	
		if (sequenceIn < 0.0 || rangeKey === app.encoder.ENCODE_ENTIRE) sequenceIn = 0.0; // if no in-point is set it´s -40000
		if (sequenceOut < 0.0 || rangeKey === app.encoder.ENCODE_ENTIRE) sequenceOut = 400000;
		return {start: sequenceIn, end: sequenceOut};
	},

	fio_get_active_sequence_markers: function (sequenceIn, sequenceOut) {
		if (!sequenceIn) {
			var range = $._fio_PPRO.fio_get_active_sequence_range()
			sequenceIn = range.start;
			sequenceOut = range.end;
		}
		var sequence = app.project.activeSequence;
		if (typeof(sequence) !== 'object') { return null; }

		// collect markers in the sequence range
		var markers = sequence.markers; // create Markercollection
		if (typeof(markers) !== 'object' || markers.numMarkers < 1) return null;
		var collectedMarkers = [];
		
		var marker = markers.getFirstMarker();
		while (typeof(marker) === 'object'){
			// skip non-Comment markers or marker outside the range
			if (marker.type != "Comment" || marker.start.seconds < sequenceIn || marker.start.seconds > sequenceOut){
				marker = markers.getNextMarker(marker);
				continue;
			}
			collectedMarkers.push(marker);
			marker = markers.getNextMarker(marker);
		}
		
		// create stringyfied marker objects
		var frameLength = sequence.timebase / 254016000000;
		var collectedMarkersCount = collectedMarkers.length;
		var UIDs = [];
		while (UIDs.length < collectedMarkersCount) UIDs.push(this.fio_get_alpha_num_uid(6));
		var markerObjectStrings = [];

		for (var i = 0; i < collectedMarkersCount; i++) {
			var collectedMarker = collectedMarkers[i];

			// add uid to marker name for later identification
			var noFrameioUID = true;
			var uid = UIDs[i];
			var test = collectedMarker.name.match(/\[#(.*?)\]/); // check if marker already has a FIO id
			if (test != null && test.length > 0) {
				uid = test[1];
				noFrameioUID = false;
			}

			// create the marker object string
			var marker_time = (collectedMarker.start.seconds - sequenceIn) / frameLength; // seconds to frames
			var duration = (collectedMarker.end.seconds - collectedMarker.start.seconds);
			var str = '{';
			str += '"timestamp": "' + marker_time + '", ';
			str += '"duration": ' + duration + ', ';
			str += '"text": "' + encodeURIComponent(collectedMarker.comments) + '", ';
			str += '"frontend_id": "' + uid;
			str += '"}';
			markerObjectStrings.push(str);

			// add uid to marker for later syncing
			if (noFrameioUID) {
				collectedMarker.name += " [#" + uid + "]";
			}
		}
		return encodeURIComponent('[' + markerObjectStrings.join(",") + ']');
	},

	fio_render_active_sequence: function(data) {
		if (!data) return;
		// $.writeln("---");
		// $.writeln(data.uid); //
		// $.writeln(data.auto_version === 1);
		// $.writeln(data.export_marker === 1);
		// $.writeln(data.keep_file === 1);
		// $.writeln(data.preset_path); //
		// $.writeln(data.render_path); //
		// $.writeln(data.render_range); //
		// $.writeln(data.file_name); //
		// $.writeln("---");

		var active_seq = app.project.activeSequence;
		if (!active_seq) {
			alert("No active sequence.");
			return null;
		}

		var jobData = {};
		jobData.seq_name = encodeURIComponent(data.file_name);
		jobData.seq_id = active_seq.sequenceID;
		jobData.keep_file = data.keep_file;
		jobData.auto_version = data.auto_version;
		jobData.project_id = app.project.documentID;

		var renderRange = app.encoder[data.render_range] || app.encoder.ENCODE_ENTIRE;
		var range = this.fio_get_active_sequence_range(renderRange)
		jobData.seq_in = range.start;
		
		// MARKER
		if(data.export_marker === 1){
			var markers = this.fio_get_active_sequence_markers(range.start, range.end);
			if(markers) jobData.marker = markers;
		}

		var out_path 	= new File(data.render_path);
		var out_preset 	= new File(data.preset_path);

		var baseName = data.file_name.replace(/[:\/\\]/g, '-');
		var extension = active_seq.getExportFileExtension(out_preset.fsName);
		var sep = isMac ? '/' : '\\';
		var full_path_to_file = out_path.fsName + sep + baseName + "." + extension;

		app.encoder.bind('onEncoderJobComplete',	$._fio_PPRO.onEncoderJobComplete);
		app.encoder.bind('onEncoderJobError', 		$._fio_PPRO.onEncoderJobError);
		app.encoder.bind('onEncoderJobProgress', 	$._fio_PPRO.onEncoderJobProgress);
		app.encoder.bind('onEncoderJobQueued', 		$._fio_PPRO.onEncoderJobQueued);

		// use these 0 or 1 settings to disable some/all metadata creation.
		app.encoder.setEmbeddedXMPEnabled(0);

		var jobID = app.encoder.encodeSequence(app.project.activeSequence, full_path_to_file, out_preset.fsName, renderRange);
		$._fio_PPRO_encoder_jobs[jobID] = jobData;

		out_path.close();
		out_preset.close();
		return jobID;
	},

	dispatchCSXSEvent: function (type, data) {
		var eoName = "lib:\PlugPlugExternalObject.dll";
		if (isMac) eoName = "lib:\PlugPlugExternalObject";
		var mylib = new ExternalObject(eoName);
		var eventObj = new CSXSEvent();
		eventObj.data = data;
		eventObj.type = type;
		eventObj.dispatch();
	},

	onEncoderJobComplete: function(jobID, outputFilePath) {
		var jobData = $._fio_PPRO_encoder_jobs[jobID];
		if (!jobData) return;
		jobData.status = "COMPLETE";
		jobData.file_path = encodeURIComponent(outputFilePath);
		jobData.platform = isMac ? "mac" : "win";

		var type = "frameio.events.RenderEvent."+jobID;
		var payload = JSON.stringify(jobData);
		$._fio_PPRO.dispatchCSXSEvent(type, payload);

		delete $._fio_PPRO_encoder_jobs[jobID];
	},

	onEncoderJobError: function(jobID,error_msg) {
		var type = "frameio.events.RenderEvent."+jobID;
		var payload = '{"status":"ERROR","message":"'+error_msg+'"}';
		$._fio_PPRO.dispatchCSXSEvent(type, payload);
	},

	onEncoderJobProgress: function(jobID, progress) {
		var type = "frameio.events.RenderProgressEvent."+jobID;
		$._fio_PPRO.dispatchCSXSEvent(type, progress);
	},

	onEncoderJobQueued: function(jobID) {
		app.encoder.startBatch();
	},

	fio_index_projects: function() {
		var projectsCount = app.projects.numProjects;
		var crawled_items = 0;
		for (var n = 0; n < projectsCount; n++) {
			var project = app.projects[n];
			var projItemAddresses = {};
			var stack = ["root"];

			while (stack.length > 0) {
				var address = stack.shift();
				var item = (address === "root") ? project.rootItem : this._fio_get_item_at_address(address, project);
				if (!item || !item.children || item.children.numItems < 1) continue;
				var numChildren = item.children.numItems;
				for (var i = 0; i < numChildren; i++) {
					crawled_items += 1;
					var child = item.children[i];
					if (!child) continue;
					var child_address = address + ":" + i.toString();

					if (child.isSequence()) {
							projItemAddresses[child.nodeId] = child_address;
					} else if(child.type === ProjectItemType.BIN) {
						stack.push(child_address);
					}
				} // for loop
			} // while loop

			// search for the sequences
			var numSequences = project.sequences.numSequences;
			for (var s = 0; s < numSequences; s++) {
				var seq = project.sequences[s];
				if (!seq || !seq.projectItem || !projItemAddresses[seq.projectItem.nodeId]) continue;

				var data = this.fio_get_xmp_data(seq.projectItem) || {};
				var payload = {
					address: projItemAddresses[seq.projectItem.nodeId],
					file_refs: data.file_refs,
					project_id: project.documentID,
					seq_id: seq.sequenceID,
					versions: data.versions,
				};
				this._fio_dispatch_sync_event({data: payload, type: "item"});
			}
		}
		this._fio_dispatch_sync_event({data: crawled_items.toString(), type: "end"});
	},

	_fio_dispatch_sync_event: function(event) {
		// event -> {data: (String), type: ("item" | "progress" | "end" | "error")}
		var type = "frameio.events.sync";
		var payload = JSON.stringify(event);
		$._fio_PPRO.dispatchCSXSEvent(type, payload);
	},

	/**
	* Searches the sequence across all projects.
	* If projectId is set, it will only search in that project.
	*/
	_fio_get_sequence_by_id: function (sequenceId, projectId) {
		if (typeof sequenceId !== 'string') return;
		var projectsCount = app.projects.numProjects;
		for (var n = 0; n < projectsCount; n++) {
			var project = app.projects[n];
			if (projectId && project.documentID !== projectId) continue;
			var sequences = project.sequences;
			var sequencesCount = sequences.numSequences;
			for (var i = 0; i < sequencesCount; i++) {
				var sequence = sequences[i];
				if (sequence.sequenceID === sequenceId) return sequence;
			}
		}
	},

	fio_mark_sequence_as_uploaded : function(seq_id, file_ref_id, projectId){
		var sequence = $._fio_PPRO._fio_get_sequence_by_id(seq_id);
		if (!sequence || !sequence.projectItem) return "[ERROR] No sequence found for id: " + seq_id;

		var projectItem = sequence.projectItem;
		$._fio_PPRO.fio_set_xmp_data({item: projectItem, file_ref_id: file_ref_id});

		var data = $._fio_PPRO.fio_get_xmp_data(projectItem) || {};
		var payload = {
			file_refs: data.file_refs,
			project_id: projectId,
			seq_id: seq_id,
			versions: data.versions,
		};
		this._fio_dispatch_sync_event({data: payload, type: "item"});
		this._fio_dispatch_sync_event({data: "1", type: "end"});
		return "success";
	},

	fio_move_sequence_playhead : function(seq_id, ticks) {
		var sequence = $._fio_PPRO._fio_get_sequence_by_id(seq_id);
		if (!sequence) return;
		sequence.setPlayerPosition((ticks >= 0) ? ticks.toString() : "0");
	},

	fio_move_active_sequence_playhead_to_frame : function (frame) {
		var active_seq = app.project.activeSequence;
		if (active_seq == null || active_seq == undefined) return;
		ticks = active_seq.timebase * frame;
		active_seq.setPlayerPosition((ticks >= 0) ? ticks.toString() : "0");
	},

	fio_open_sequence_with_playhead_time: function (seq_id, ticks) {
		var projectsCount = app.projects.numProjects;
		for (var n = 0; n < projectsCount; n++) {
			var project = app.projects[n];

			if(project.openSequence(seq_id)){
				var sequence = $._fio_PPRO._fio_get_sequence_by_id(seq_id, project.documentID);
				sequence.setPlayerPosition((ticks >= 0) ? ticks.toString() : "0");
				return (254016000000 / sequence.timebase); // return sequence fps
			}
		}
		return false;
	},

	fio_link_file_ref_to_active_sequence : function (file_ref_id, offset_frames, player_time){
		var sequence = app.project.activeSequence;
		if (!sequence || !sequence.projectItem) return undefined;

		// convert frames to seconds
		var offset = (offset_frames * sequence.timebase) / 254016000000;
		offset = offset - player_time;

		// store the data on the projectItem's metadata
		this.fio_set_xmp_data({item: sequence.projectItem, file_ref_id: file_ref_id});
		return JSON.stringify({
			file_ref_id: file_ref_id,
			offset: offset,
			project_id: app.project.documentID,
			seq_id: sequence.sequenceID,
			sync: 1
		});
	},

	fio_remove_file_ref_history_from_sequence: function (seq_id){
		var sequence = $._fio_PPRO._fio_get_sequence_by_id(seq_id);
		if (!sequence || !sequence.projectItem) return;

		var xmp = this._fio_get_XMPMeta_for_projItem(sequence.projectItem);
		if (xmp === undefined) return;
		if (xmp.doesPropertyExist(XMPConst.NS_XML, "versionIDs")) {
			xmp.deleteProperty(XMPConst.NS_XML, "versionIDs");
			var xmp_as_str = xmp.serialize();
			sequence.projectItem.setXMPMetadata(xmp_as_str);
		}
	},

	fio_get_alpha_num_uid: function (num_char) {
		var index = "abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
		var result = "";
		while(result.length < (num_char+1)){
			result += index.charAt(Math.floor(Math.random() * index.length));
		}
		return result;
	},

	fio_get_sequence_name: function (seq_id) {
		var sequence = $._fio_PPRO._fio_get_sequence_by_id(seq_id);
		if (sequence) return encodeURIComponent(sequence.name);
		return undefined;
	},


	////////// BIN ACTIONS //////////
	fio_get_bins_at_root: function () {
		var num = app.project.rootItem.children.numItems;
		var result = [{ address: "root", name_encoded: encodeURIComponent("PROJECT ROOT") }];
		for (var i=0; i<num;i++){
			var item = app.project.rootItem.children[i];
			if (item.type == ProjectItemType.BIN){
				result.push({ address: "root:"+i.toString(), name_encoded: encodeURIComponent(item.name)});
			}
		}
		return JSON.stringify(result); // stringify Array
	},

	fio_get_contents_of_bin: function (address) {
		var biny;
		if (address === "root") biny  = app.project.rootItem;
		else biny = app.project.rootItem.children[parseInt(address.split(":")[1])];
		if (biny == undefined || biny == null) return;
		var result = [];
		var traverse = function (proj_item,address_idx){
			var UIDs = [];
			var len = proj_item.children.numItems;
			// first create unique ids, so we don´t have to create them in the 2nd loop,
			// which would result in always having the same uid
			for (var u=0; u<len; u++) UIDs.push($._fio_PPRO.fio_get_alpha_num_uid(6));
			for (var i=0; i<len; i++){
				var item = proj_item.children[i];
				if (!item) continue;
				var current_address = address_idx+':'+i.toString();
				if (item.type == ProjectItemType.CLIP || item.type == ProjectItemType.FILE){
					var media_path = item.getMediaPath();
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
				if (item.type == ProjectItemType.BIN){
					var obj = '{';
					obj += '"type":"bin",';
					obj += '"address":"'+current_address+'",';
					obj += '"name":"'+encodeURIComponent(item.name)+'",';
					obj += '"parent_bin_name":"'+encodeURIComponent(proj_item.name)+'",';
					obj += '"parent_bin_address":"'+address_idx+'"';
					obj += '}';
					result.push(obj);
					traverse(item,current_address);
				}
			}
		}
		var root_bin = '{';
		root_bin += '"type":"bin",';
		root_bin += '"address":"'+address+'",';
		root_bin += '"name":"'+encodeURIComponent(biny.name)+'"';
		root_bin += '}';
		result.push(root_bin);
		traverse(biny,address);
		return '['+result.join(",")+']'; // stringify Array
	},

	////////// BIN ACTIONS END //////////
	fio_save_and_get_project_path: function(){
		app.project.save;
		return encodeURIComponent(app.project.path);
	},

	fio_get_active_sequence_property: function (prop) {
		try{
			return eval("app.project.activeSequence."+prop);
		} catch (err){
			return undefined;
		}
	},

	fio_get_current_projectId: function () {
		try {
			return app.project.documentID;
		} catch(err) {
			return undefined;
		}
	},
	fio_get_projectIds: function () {
		try {
			var projectsCount = app.projects.numProjects;
			var projectIds = [];
			for (var n = 0; n < projectsCount; n++) {
				projectIds.push(app.projects[n].documentID);
			}
			return JSON.stringify(projectIds);
		} catch(err) {
			return '[]';
		}
	},

	fio_get_app_version: function () {
		var components = app.version.split(".");
		if (!components || components.length < 1) return undefined;
		for (var i = 0; i < components.length; i++) {
			if (components[i].length < 2) components[i] = "0" + components[i];
		}
		return parseInt(components.join(""));
	}
};

