/* @ts-self-types="./ifc-lite.d.ts" */
import { hostCall0, hostCall1, hostReflectGet } from './snippets/ifc-lite-wasm-cda0a9d637d1a30b/inline0.js';
import * as import1 from "./snippets/ifc-lite-wasm-cda0a9d637d1a30b/inline0.js"


export class AlignmentAxisJs {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        AlignmentAxisJsFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_alignmentaxisjs_free(ptr, 0);
    }
    /**
     * @returns {string | undefined}
     */
    get GlobalId() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.alignmentaxisjs_GlobalId(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            let v1;
            if (r0 !== 0) {
                v1 = getStringFromWasm0(r0, r1);
                wasm.__wbindgen_export3(r0, r1 * 1, 1);
            }
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {string | undefined}
     */
    get Name() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.alignmentaxisjs_Name(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            let v1;
            if (r0 !== 0) {
                v1 = getStringFromWasm0(r0, r1);
                wasm.__wbindgen_export3(r0, r1 * 1, 1);
            }
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {boolean}
     */
    get approximate() {
        const ret = wasm.alignmentaxisjs_approximate(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * [horizontal distance, IFC Z-up point XYZ, normalized world tangent XYZ].
     * Coordinates remain f64 absolute metres; no renderer origin is applied.
     * @param {number} distance_m
     * @returns {Float64Array}
     */
    evaluate(distance_m) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.alignmentaxisjs_evaluate(retptr, this.__wbg_ptr, distance_m);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            var r3 = getDataViewMemory0().getInt32(retptr + 4 * 3, true);
            if (r3) {
                throw takeFromExternrefTable0(r2);
            }
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {number}
     */
    get expressId() {
        const ret = wasm.alignmentaxisjs_expressId(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get geometricHorizontalLengthMeters() {
        const ret = wasm.alignmentaxisjs_geometricHorizontalLengthMeters(this.__wbg_ptr);
        return ret;
    }
    /**
     * @param {string} content
     * @param {number} express_id
     */
    constructor(content, express_id) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val2 = +express_id;
            const ptr0 = passStringToWasm0(content, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            const len0 = WASM_VECTOR_LEN;
            wasm.alignmentaxisjs_new(retptr, ptr0, len0, val2);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            this.__wbg_ptr = r0;
            AlignmentAxisJsFinalization.register(this, this.__wbg_ptr, this);
            return this;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
}
if (Symbol.dispose) AlignmentAxisJs.prototype[Symbol.dispose] = AlignmentAxisJs.prototype.free;

/**
 * One batch's compact records, returned by [`MeshCollection::encode_compact`].
 * Every getter copies its column into a new typed array.
 */
export class CompactBatch {
    static __wrap(ptr) {
        const obj = Object.create(CompactBatch.prototype);
        obj.__wbg_ptr = ptr;
        CompactBatchFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        CompactBatchFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_compactbatch_free(ptr, 0);
    }
    /**
     * Three f64 per encoded mesh: its first source vertex in the collection's frame (`origin + position`,
     * computed as the renderer's `chunkCellKey` computes it). Records hold that vertex only to within half
     * a step, which can put a mesh on the other side of a spatial chunk plane than the f32 load files it.
     * @returns {Float64Array}
     */
    get anchors() {
        const ret = wasm.compactbatch_anchors(this.__wbg_ptr);
        return ret;
    }
    /**
     * Six f64 per encoded mesh: its AABB in the collection's frame (Y-up,
     * RTC-relative `origin + position`), min x, y, z then max x, y, z.
     * @returns {Float64Array}
     */
    get bounds() {
        const ret = wasm.compactbatch_bounds(this.__wbg_ptr);
        return ret;
    }
    /**
     * Three i32 per encoded mesh: its cell indices at its level.
     * @returns {Int32Array}
     */
    get cells() {
        const ret = wasm.compactbatch_cells(this.__wbg_ptr);
        return ret;
    }
    /**
     * Mesh-local u16 triangle indices.
     * @returns {Uint16Array}
     */
    get indices() {
        const ret = wasm.compactbatch_indices(this.__wbg_ptr);
        return ret;
    }
    /**
     * Lexicographically first referenced authored corner normal per welded vertex.
     * @returns {Float32Array}
     */
    get lodNormals() {
        const ret = wasm.compactbatch_lodNormals(this.__wbg_ptr);
        return ret;
    }
    /**
     * Number of encoded meshes (table rows).
     * @returns {number}
     */
    get meshCount() {
        const ret = wasm.compactbatch_meshCount(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Records in [`RECORD_FORMAT`]: always true. An older build has no such getter; its records hold welded normal sums.
     * @returns {boolean}
     */
    get normalModes() {
        const ret = wasm.compactbatch_normalModes(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * 12 bytes per welded vertex: u16 x, y, z offsets, u16 oct normal (low bit: orientation mode), u32 entity lane.
     * @returns {Uint8Array}
     */
    get records() {
        const ret = wasm.compactbatch_records(this.__wbg_ptr);
        return ret;
    }
    /**
     * Meshes left on the f32 path, by reason: textured, empty, non-finite, id
     * range, extent, welded vertices, collapse, normals, index range.
     * @returns {Uint32Array}
     */
    get refusals() {
        const ret = wasm.compactbatch_refusals(this.__wbg_ptr);
        return ret;
    }
    /**
     * Seven u32 per encoded mesh: mesh index in the collection, vertex start,
     * vertex count, index start, index count, lattice level (step = 2^-level m),
     * source vertex count (before welding).
     * @returns {Uint32Array}
     */
    get table() {
        const ret = wasm.compactbatch_table(this.__wbg_ptr);
        return ret;
    }
    /**
     * `[inVertices, inTriangles, outVertices, outTriangles]` over the encoded meshes.
     * @returns {Float64Array}
     */
    get totals() {
        const ret = wasm.compactbatch_totals(this.__wbg_ptr);
        return ret;
    }
    /**
     * Three f64 per encoded mesh: its window origin in units of its level's step.
     * @returns {Float64Array}
     */
    get windows() {
        const ret = wasm.compactbatch_windows(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) CompactBatch.prototype[Symbol.dispose] = CompactBatch.prototype.free;

/**
 * A collection of resolved grid axes.
 */
export class GridAxisCollection {
    static __wrap(ptr) {
        const obj = Object.create(GridAxisCollection.prototype);
        obj.__wbg_ptr = ptr;
        GridAxisCollectionFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        GridAxisCollectionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_gridaxiscollection_free(ptr, 0);
    }
    /**
     * Get the axis at `index`. Returns `undefined` for out-of-bounds index.
     * @param {number} index
     * @returns {GridAxisJs | undefined}
     */
    getAxis(index) {
        const ret = wasm.gridaxiscollection_getAxis(this.__wbg_ptr, index);
        return ret === 0 ? undefined : GridAxisJs.__wrap(ret);
    }
    /**
     * Whether the collection is empty.
     * @returns {boolean}
     */
    get isEmpty() {
        const ret = wasm.gridaxiscollection_isEmpty(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Number of grid axes.
     * @returns {number}
     */
    get length() {
        const ret = wasm.gridaxiscollection_length(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) GridAxisCollection.prototype[Symbol.dispose] = GridAxisCollection.prototype.free;

/**
 * One grid axis: tag + endpoints in renderer Y-up world space (metres).
 */
export class GridAxisJs {
    static __wrap(ptr) {
        const obj = Object.create(GridAxisJs.prototype);
        obj.__wbg_ptr = ptr;
        GridAxisJsFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        GridAxisJsFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_gridaxisjs_free(ptr, 0);
    }
    /**
     * Express ID of the `IfcGridAxis`.
     * @returns {number}
     */
    get axisId() {
        const ret = wasm.gridaxisjs_axisId(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * End endpoint `[x, y, z]` in renderer Y-up world space (metres).
     * @returns {Float32Array}
     */
    get end() {
        const ret = wasm.gridaxisjs_end(this.__wbg_ptr);
        return ret;
    }
    /**
     * Express ID of the owning `IfcGrid`.
     * @returns {number}
     */
    get gridId() {
        const ret = wasm.gridaxisjs_gridId(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Start endpoint `[x, y, z]` in renderer Y-up world space (metres).
     * @returns {Float32Array}
     */
    get start() {
        const ret = wasm.gridaxisjs_start(this.__wbg_ptr);
        return ret;
    }
    /**
     * Axis tag (e.g. `"A"`, `"1"`); empty string when unauthored.
     * @returns {string}
     */
    get tag() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.gridaxisjs_tag(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
}
if (Symbol.dispose) GridAxisJs.prototype[Symbol.dispose] = GridAxisJs.prototype.free;

/**
 * Main IFC-Lite API
 */
export class IfcAPI {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        IfcAPIFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_ifcapi_free(ptr, 0);
    }
    /**
     * Record the content-key plan index of planned jobs (`planIndex` of the
     * pre-pass `jobs` events; unplanned entries are skipped). Effective only
     * once `setGlobalInstancePlan` armed the load. Mismatched lengths record nothing.
     * @param {Uint32Array | number[]} job_ids
     * @param {Uint32Array | number[]} plan_index
     */
    addGlobalKeyPlan(job_ids, plan_index) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray32ToWasm0(job_ids, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(plan_index, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.ifcapi_addGlobalKeyPlan(this.__wbg_ptr, ptr0, len0, ptr1, len1);
    }
    /**
     * Run the pre-pass ONCE and return serialized results for worker distribution.
     * Takes raw bytes (&[u8]) to avoid TextDecoder overhead.
     * @param {Uint8Array | number[]} data
     * @returns {any}
     */
    buildPrePassOnce(data) {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.ifcapi_buildPrePassOnce(this.__wbg_ptr, ptr0, len0);
        return ret;
    }
    /**
     * Existing sharded prepass plus an exact full-source key in complete.
     * @param {Uint8Array | number[]} data
     * @param {Function} on_event
     * @param {number} chunk_size
     * @param {string[] | null | undefined} disabled_type_names
     * @param {boolean} skip_type_geometry
     * @param {Uint32Array | number[]} index_ids
     * @param {Uint32Array | number[]} index_starts
     * @param {Uint32Array | number[]} index_lengths
     * @param {Uint8Array | number[]} index_classes
     * @returns {any}
     */
    buildPrePassStreamingShardedWithSourceFingerprint(data, on_event, chunk_size, disabled_type_names, skip_type_geometry, index_ids, index_starts, index_lengths, index_classes) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val7 = +chunk_size;
            const val8 = +skip_type_geometry;
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5;
            try {
                ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = isLikeNone(disabled_type_names) ? 0 : passArrayJsValueToWasm0(disabled_type_names, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArray32ToWasm0(index_ids, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArray32ToWasm0(index_starts, wasm.__wbindgen_export);
                len3 = WASM_VECTOR_LEN;
                ptr4 = passArray32ToWasm0(index_lengths, wasm.__wbindgen_export);
                len4 = WASM_VECTOR_LEN;
                ptr5 = passArray8ToWasm0(index_classes, wasm.__wbindgen_export);
                len5 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 1, 1); }
                if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
                if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export7(ptr1, len1); wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 1, 1); }
                throw e;
            }
            wasm.ifcapi_buildPrePassStreamingShardedWithSourceFingerprint(retptr, this.__wbg_ptr, ptr0, len0, on_event, val7, ptr1, len1, val8, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return takeFromExternrefTable0(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Sharded pre-pass variant: same scan/discovery/jobs/columns pipeline as
     * `buildPrePassStreaming`, but
     *  1. the entity index is PREBUILT from the host's stitched shard columns
     *     (file order; see `scanEntityIndexShard`) — the scan skips its inline
     *     index build, the meta RTC ladder resolves against the FULL index
     *     (no partial-ladder full-rescan detour), and the post-scan
     *     `entity-index` event is skipped (the host already delivered it), and
     *  2. styles resolution is EXTERNAL: the styled-item spans are resolved as
     *     shard slices on the geometry workers (`resolveStyledItemsShard`);
     *     this call stashes the SUPPORT spans + plane-angle scale, and the
     *     follow-up `finalizePrepassStyles` merges + flattens into the exact
     *     styles payload the serial path emits. NO `styles` event is emitted
     *     here.
     * @param {Uint8Array | number[]} data
     * @param {Function} on_event
     * @param {number} chunk_size
     * @param {string[] | null | undefined} disabled_type_names
     * @param {boolean} skip_type_geometry
     * @param {Uint32Array | number[]} index_ids
     * @param {Uint32Array | number[]} index_starts
     * @param {Uint32Array | number[]} index_lengths
     * @param {Uint8Array | number[]} index_classes
     * @returns {any}
     */
    buildPrePassStreamingSharded(data, on_event, chunk_size, disabled_type_names, skip_type_geometry, index_ids, index_starts, index_lengths, index_classes) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val7 = +chunk_size;
            const val8 = +skip_type_geometry;
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5;
            try {
                ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = isLikeNone(disabled_type_names) ? 0 : passArrayJsValueToWasm0(disabled_type_names, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArray32ToWasm0(index_ids, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArray32ToWasm0(index_starts, wasm.__wbindgen_export);
                len3 = WASM_VECTOR_LEN;
                ptr4 = passArray32ToWasm0(index_lengths, wasm.__wbindgen_export);
                len4 = WASM_VECTOR_LEN;
                ptr5 = passArray8ToWasm0(index_classes, wasm.__wbindgen_export);
                len5 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 1, 1); }
                if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
                if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export7(ptr1, len1); wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 1, 1); }
                throw e;
            }
            wasm.ifcapi_buildPrePassStreamingSharded(retptr, this.__wbg_ptr, ptr0, len0, on_event, val7, ptr1, len1, val8, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return takeFromExternrefTable0(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Existing streaming prepass plus an exact full-source key in complete.
     * @param {Uint8Array | number[]} data
     * @param {Function} on_event
     * @param {number} chunk_size
     * @param {string[] | null | undefined} disabled_type_names
     * @param {boolean} skip_type_geometry
     * @returns {any}
     */
    buildPrePassStreamingWithSourceFingerprint(data, on_event, chunk_size, disabled_type_names, skip_type_geometry) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val3 = +chunk_size;
            const val4 = +skip_type_geometry;
            let ptr0, len0, ptr1, len1;
            try {
                ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = isLikeNone(disabled_type_names) ? 0 : passArrayJsValueToWasm0(disabled_type_names, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr1) { wasm.__wbindgen_export7(ptr1, len1); wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 1, 1); }
                throw e;
            }
            wasm.ifcapi_buildPrePassStreamingWithSourceFingerprint(retptr, this.__wbg_ptr, ptr0, len0, on_event, val3, ptr1, len1, val4);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return takeFromExternrefTable0(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Streaming pre-pass: emits geometry jobs in chunks via a JS callback
     * instead of waiting for the full file scan to complete.
     *
     * Single linear walk over the file:
     *   1. Builds the entity index incrementally from the same scan that
     *      collects geometry jobs (a separate index scan would double
     *      wall-clock).
     *   2. At the 50th accepted geometry job, resolves unit scale + RTC
     *      (including a project not yet scanned) and emits `meta`.
     *   3. After scan completion, emits the complete entity index, styles,
     *      worker columns and chunked jobs with affinity keys.
     *   4. Emits `complete` with the total job count.
     *
     * The callback receives a single `JsValue` argument shaped as one of:
     *   `{ type: "meta", unitScale, rtcOffset: [x,y,z], needsShift, buildingRotation? }`
     *   `{ type: "jobs", jobs: Uint32Array }`     // [id, start, end] triples
     *   `{ type: "complete", totalJobs }`
     * @param {Uint8Array | number[]} data
     * @param {Function} on_event
     * @param {number} chunk_size
     * @param {string[] | null | undefined} disabled_type_names
     * @param {boolean} skip_type_geometry
     * @returns {any}
     */
    buildPrePassStreaming(data, on_event, chunk_size, disabled_type_names, skip_type_geometry) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val3 = +chunk_size;
            const val4 = +skip_type_geometry;
            let ptr0, len0, ptr1, len1;
            try {
                ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = isLikeNone(disabled_type_names) ? 0 : passArrayJsValueToWasm0(disabled_type_names, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr1) { wasm.__wbindgen_export7(ptr1, len1); wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 1, 1); }
                throw e;
            }
            wasm.ifcapi_buildPrePassStreaming(retptr, this.__wbg_ptr, ptr0, len0, on_event, val3, ptr1, len1, val4);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return takeFromExternrefTable0(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Clear the cached entity index (call between loads when reusing
     * the same `IfcAPI` instance — e.g. the parser worker keeps one
     * `IfcAPI` alive across multiple `parse` requests).
     *
     * Recovers a poisoned cache Mutex instead of panicking; see `mod_tests.rs`.
     */
    clearPrePassCache() {
        wasm.ifcapi_clearPrePassCache(this.__wbg_ptr);
    }
    /**
     * Extract raw profile polygons from all building elements with `IfcExtrudedAreaSolid`
     * representations.
     *
     * Returns a [`ProfileCollection`] whose entries each carry:
     * - A 2D polygon (outer + holes) in local profile space (metres)
     * - A 4 × 4 column-major transform in WebGL Y-up world space
     * - Extrusion direction (world space) and depth (metres)
     *
     * Use [`ProfileProjector`] (TypeScript) to convert these into `DrawingLine[]`
     * for clean projection without tessellation artifacts.
     *
     * ```javascript
     * const api = new IfcAPI();
     * const profiles = api.extractProfiles(ifcContent, 0);
     * console.log('Profiles:', profiles.length);
     * for (let i = 0; i < profiles.length; i++) {
     *   const p = profiles.get(i);
     *   console.log(p.ifcType, 'depth:', p.extrusionDepth);
     * }
     * ```
     * @param {string} content
     * @param {number} model_index
     * @returns {ProfileCollection}
     */
    extractProfiles(content, model_index) {
        const val2 = +model_index;
        const ptr0 = passStringToWasm0(content, wasm.__wbindgen_export, wasm.__wbindgen_export2);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.ifcapi_extractProfiles(this.__wbg_ptr, ptr0, len0, val2);
        return ProfileCollection.__wrap(ret);
    }
    /**
     * Finalize prepass styles against the installed source and entity index.
     * @param {Uint32Array | number[]} orphan_ids
     * @param {Float32Array | number[]} orphan_colors
     * @param {Uint32Array | number[]} geom_ids
     * @param {Float32Array | number[]} geom_colors
     * @param {Uint32Array | number[]} colour_map_spans
     * @param {Uint32Array | number[]} material_def_spans
     * @param {Uint32Array | number[]} rel_material_spans
     * @param {Uint32Array | number[]} void_spans
     * @param {Uint32Array | number[]} fills_spans
     * @param {Uint32Array | number[]} aggregate_spans
     * @param {number} plane_angle_to_radians
     * @returns {any}
     */
    finalizePrepassStylesFromSource(orphan_ids, orphan_colors, geom_ids, geom_colors, colour_map_spans, material_def_spans, rel_material_spans, void_spans, fills_spans, aggregate_spans, plane_angle_to_radians) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val11 = +plane_angle_to_radians;
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8, ptr9, len9;
            try {
                ptr0 = passArray32ToWasm0(orphan_ids, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArrayF32ToWasm0(orphan_colors, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArray32ToWasm0(geom_ids, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArrayF32ToWasm0(geom_colors, wasm.__wbindgen_export);
                len3 = WASM_VECTOR_LEN;
                ptr4 = passArray32ToWasm0(colour_map_spans, wasm.__wbindgen_export);
                len4 = WASM_VECTOR_LEN;
                ptr5 = passArray32ToWasm0(material_def_spans, wasm.__wbindgen_export);
                len5 = WASM_VECTOR_LEN;
                ptr6 = passArray32ToWasm0(rel_material_spans, wasm.__wbindgen_export);
                len6 = WASM_VECTOR_LEN;
                ptr7 = passArray32ToWasm0(void_spans, wasm.__wbindgen_export);
                len7 = WASM_VECTOR_LEN;
                ptr8 = passArray32ToWasm0(fills_spans, wasm.__wbindgen_export);
                len8 = WASM_VECTOR_LEN;
                ptr9 = passArray32ToWasm0(aggregate_spans, wasm.__wbindgen_export);
                len9 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr9) { wasm.__wbindgen_export3(ptr9, len9 * 4, 4); }
                if (ptr8) { wasm.__wbindgen_export3(ptr8, len8 * 4, 4); }
                if (ptr7) { wasm.__wbindgen_export3(ptr7, len7 * 4, 4); }
                if (ptr6) { wasm.__wbindgen_export3(ptr6, len6 * 4, 4); }
                if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 4, 4); }
                if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
                if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
                throw e;
            }
            wasm.ifcapi_finalizePrepassStylesFromSource(retptr, this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8, ptr9, len9, val11);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return takeFromExternrefTable0(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Sharded pre-pass: merge the shard-resolved styled-item columns with the
     * SUPPORT spans (extracted host-side from the shard classes) and run the
     * CANONICAL styles flatten. Returns the exact `styles` event payload the
     * serial path emits. Runs on any worker with `setEntityIndex` installed.
     * Span arguments are `[id, start, len]` triples; `plane_angle_to_radians`
     * comes from the meta event. `orphanColors` / `geomColors` carry exactly
     * four floats per id in `orphanIds` / `geomIds`; any other length throws
     * before either column is read. The payload's `styleFinishes` come from
     * the geometry finishes a preceding `setPrepassGeometryFinishes` stashed
     * (consumed here); without that call they are all NaN.
     * @param {Uint8Array | number[]} data
     * @param {Uint32Array | number[]} orphan_ids
     * @param {Float32Array | number[]} orphan_colors
     * @param {Uint32Array | number[]} geom_ids
     * @param {Float32Array | number[]} geom_colors
     * @param {Uint32Array | number[]} colour_map_spans
     * @param {Uint32Array | number[]} material_def_spans
     * @param {Uint32Array | number[]} rel_material_spans
     * @param {Uint32Array | number[]} void_spans
     * @param {Uint32Array | number[]} fills_spans
     * @param {Uint32Array | number[]} aggregate_spans
     * @param {number} plane_angle_to_radians
     * @returns {any}
     */
    finalizePrepassStyles(data, orphan_ids, orphan_colors, geom_ids, geom_colors, colour_map_spans, material_def_spans, rel_material_spans, void_spans, fills_spans, aggregate_spans, plane_angle_to_radians) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val12 = +plane_angle_to_radians;
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8, ptr9, len9, ptr10, len10;
            try {
                ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArray32ToWasm0(orphan_ids, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArrayF32ToWasm0(orphan_colors, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArray32ToWasm0(geom_ids, wasm.__wbindgen_export);
                len3 = WASM_VECTOR_LEN;
                ptr4 = passArrayF32ToWasm0(geom_colors, wasm.__wbindgen_export);
                len4 = WASM_VECTOR_LEN;
                ptr5 = passArray32ToWasm0(colour_map_spans, wasm.__wbindgen_export);
                len5 = WASM_VECTOR_LEN;
                ptr6 = passArray32ToWasm0(material_def_spans, wasm.__wbindgen_export);
                len6 = WASM_VECTOR_LEN;
                ptr7 = passArray32ToWasm0(rel_material_spans, wasm.__wbindgen_export);
                len7 = WASM_VECTOR_LEN;
                ptr8 = passArray32ToWasm0(void_spans, wasm.__wbindgen_export);
                len8 = WASM_VECTOR_LEN;
                ptr9 = passArray32ToWasm0(fills_spans, wasm.__wbindgen_export);
                len9 = WASM_VECTOR_LEN;
                ptr10 = passArray32ToWasm0(aggregate_spans, wasm.__wbindgen_export);
                len10 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr10) { wasm.__wbindgen_export3(ptr10, len10 * 4, 4); }
                if (ptr9) { wasm.__wbindgen_export3(ptr9, len9 * 4, 4); }
                if (ptr8) { wasm.__wbindgen_export3(ptr8, len8 * 4, 4); }
                if (ptr7) { wasm.__wbindgen_export3(ptr7, len7 * 4, 4); }
                if (ptr6) { wasm.__wbindgen_export3(ptr6, len6 * 4, 4); }
                if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 4, 4); }
                if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
                if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 1, 1); }
                throw e;
            }
            wasm.ifcapi_finalizePrepassStyles(retptr, this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8, ptr9, len9, ptr10, len10, val12);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return takeFromExternrefTable0(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Get WASM memory for zero-copy access
     * @returns {any}
     */
    getMemory() {
        const ret = wasm.ifcapi_getMemory(this.__wbg_ptr);
        return ret;
    }
    /**
     * Structured pipeline diagnostics accumulated across every
     * `processGeometryBatch*` call since the last load reset
     * (`buildPrePassOnce` / streaming prepass / `setEntityIndex` /
     * `setSourceBytes`), as a plain JS object with a `schemaVersion` field.
     * Returns `undefined` until a batch runs or a prepass refusal or omitted
     * type record (`omittedTypeRecords`, #8341) is recorded;
     * `clearPrePassCache` preserves the report for post-load inspection.
     * Includes per-batch summed geometry wall time, mesh/triangle counts,
     * the degenerate-backstop drop count, and the CSG failure aggregates.
     * @returns {any}
     */
    getPipelineDiagnostics() {
        const ret = wasm.ifcapi_getPipelineDiagnostics(this.__wbg_ptr);
        return ret;
    }
    /**
     * Check if API is initialized
     * @returns {boolean}
     */
    get is_ready() {
        const ret = wasm.ifcapi_is_ready(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Mesh one leaf tile (`<= 256` products) from the active `SparseSource` arena.
     * When `plane_angle_to_radians` is omitted, resolves from installed
     * `IfcProject`/`IfcUnitAssignment` records (defaulting to `1.0` rad if absent,
     * so degree models without installed unit records must pass it explicitly).
     * @param {Uint32Array | number[]} product_ids
     * @param {number} unit_scale
     * @param {number} rtc_x
     * @param {number} rtc_y
     * @param {number} rtc_z
     * @param {boolean} needs_shift
     * @param {number} tile_origin_yup_x
     * @param {number} tile_origin_yup_y
     * @param {number} tile_origin_yup_z
     * @param {Uint32Array | number[]} void_keys
     * @param {Uint32Array | number[]} void_counts
     * @param {Uint32Array | number[]} void_values
     * @param {Uint32Array | number[]} style_ids
     * @param {Uint8Array | number[]} style_colors
     * @param {number | null | undefined} plane_angle_to_radians
     * @param {Uint32Array | number[]} known_rep_map_ids
     * @param {Uint32Array | number[]} built_proto_hashes
     * @returns {any}
     */
    meshUnboundedTileSparse(product_ids, unit_scale, rtc_x, rtc_y, rtc_z, needs_shift, tile_origin_yup_x, tile_origin_yup_y, tile_origin_yup_z, void_keys, void_counts, void_values, style_ids, style_colors, plane_angle_to_radians, known_rep_map_ids, built_proto_hashes) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val9 = +unit_scale;
            const val10 = +rtc_x;
            const val11 = +rtc_y;
            const val12 = +rtc_z;
            const val13 = +needs_shift;
            const val14 = +tile_origin_yup_x;
            const val15 = +tile_origin_yup_y;
            const val16 = +tile_origin_yup_z;
            const val17 = +(isLikeNone(plane_angle_to_radians) ? 0 : plane_angle_to_radians);
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7;
            try {
                ptr0 = passArray32ToWasm0(product_ids, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArray32ToWasm0(void_keys, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArray32ToWasm0(void_counts, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArray32ToWasm0(void_values, wasm.__wbindgen_export);
                len3 = WASM_VECTOR_LEN;
                ptr4 = passArray32ToWasm0(style_ids, wasm.__wbindgen_export);
                len4 = WASM_VECTOR_LEN;
                ptr5 = passArray8ToWasm0(style_colors, wasm.__wbindgen_export);
                len5 = WASM_VECTOR_LEN;
                ptr6 = passArray32ToWasm0(known_rep_map_ids, wasm.__wbindgen_export);
                len6 = WASM_VECTOR_LEN;
                ptr7 = passArray32ToWasm0(built_proto_hashes, wasm.__wbindgen_export);
                len7 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr7) { wasm.__wbindgen_export3(ptr7, len7 * 4, 4); }
                if (ptr6) { wasm.__wbindgen_export3(ptr6, len6 * 4, 4); }
                if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 1, 1); }
                if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
                if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
                throw e;
            }
            wasm.ifcapi_meshUnboundedTileSparse(retptr, this.__wbg_ptr, ptr0, len0, val9, val10, val11, val12, val13, val14, val15, val16, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, !isLikeNone(plane_angle_to_radians), val17, ptr6, len6, ptr7, len7);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return takeFromExternrefTable0(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Create and initialize the IFC API
     */
    constructor() {
        const ret = wasm.ifcapi_new();
        this.__wbg_ptr = ret;
        IfcAPIFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * Parse alignments in the exact RTC frame selected by the mesh pre-pass.
     * @param {string} content
     * @param {RtcFrame} frame
     * @returns {Float32Array}
     */
    parseAlignmentLinesInFrame(content, frame) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const ptr0 = passStringToWasm0(content, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            const len0 = WASM_VECTOR_LEN;
            wasm.ifcapi_parseAlignmentLinesInFrame(retptr, this.__wbg_ptr, ptr0, len0, frame);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return takeFromExternrefTable0(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Parse the file and return every `IfcAlignment` directrix as a flat
     * `Float32Array` of 3D line-list vertices `[x0,y0,z0, x1,y1,z1, …]` in
     * the renderer's Y-up world space (RTC-subtracted, metres). Consecutive
     * samples form line segments. Feed straight to
     * `renderer.setLineOverlay('alignment', ...)`.
     *
     * Returns an empty array when the file has no alignments (or none with a
     * resolvable Axis curve and placement), so the caller can clear the
     * overlay cheaply. An alignment whose authored placement cannot be
     * resolved is omitted (#7779).
     * @param {string} content
     * @returns {Float32Array}
     */
    parseAlignmentLines(content) {
        const ptr0 = passStringToWasm0(content, wasm.__wbindgen_export, wasm.__wbindgen_export2);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.ifcapi_parseAlignmentLines(this.__wbg_ptr, ptr0, len0);
        return ret;
    }
    /**
     * Parse structured grid axes in the exact frame selected by the mesh pre-pass.
     * @param {string} content
     * @param {RtcFrame} frame
     * @returns {GridAxisCollection}
     */
    parseGridAxesInFrame(content, frame) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const ptr0 = passStringToWasm0(content, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            const len0 = WASM_VECTOR_LEN;
            wasm.ifcapi_parseGridAxesInFrame(retptr, this.__wbg_ptr, ptr0, len0, frame);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return GridAxisCollection.__wrap(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Parse the file and return structured per-axis data (tag + endpoints) in
     * the renderer's Y-up world space (RTC-subtracted, metres). Use this when
     * you also need the axis tags (to render grid bubbles / labels).
     * @param {string} content
     * @returns {GridAxisCollection}
     */
    parseGridAxes(content) {
        const ptr0 = passStringToWasm0(content, wasm.__wbindgen_export, wasm.__wbindgen_export2);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.ifcapi_parseGridAxes(this.__wbg_ptr, ptr0, len0);
        return GridAxisCollection.__wrap(ret);
    }
    /**
     * Parse grid line vertices in the exact frame selected by the mesh pre-pass.
     * @param {string} content
     * @param {RtcFrame} frame
     * @returns {Float32Array}
     */
    parseGridLinesInFrame(content, frame) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const ptr0 = passStringToWasm0(content, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            const len0 = WASM_VECTOR_LEN;
            wasm.ifcapi_parseGridLinesInFrame(retptr, this.__wbg_ptr, ptr0, len0, frame);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return takeFromExternrefTable0(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Parse the file and return every `IfcGridAxis` as a flat `Float32Array`
     * of 3D line-list vertices `[x0,y0,z0, x1,y1,z1, …]` (one segment per
     * axis) in the renderer's Y-up world space (RTC-subtracted, metres). Feed
     * straight to a line pipeline (e.g. `renderer.setLineOverlay('grid', …)`).
     *
     * Returns an empty array when the file has no grids, so the caller can
     * clear the overlay cheaply. An axis with a malformed endpoint, or a grid
     * whose authored placement cannot be resolved, is omitted (#7779).
     * @param {string} content
     * @returns {Float32Array}
     */
    parseGridLines(content) {
        const ptr0 = passStringToWasm0(content, wasm.__wbindgen_export, wasm.__wbindgen_export2);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.ifcapi_parseGridLines(this.__wbg_ptr, ptr0, len0);
        return ret;
    }
    /**
     * Parse symbolic representations in the exact RTC frame selected by the
     * browser mesh pre-pass rather than detecting a second frame from the
     * whole source.
     * @param {string} content
     * @param {RtcFrame} frame
     * @returns {SymbolicRepresentationCollection}
     */
    parseSymbolicRepresentationsInFrame(content, frame) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const ptr0 = passStringToWasm0(content, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            const len0 = WASM_VECTOR_LEN;
            wasm.ifcapi_parseSymbolicRepresentationsInFrame(retptr, this.__wbg_ptr, ptr0, len0, frame);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return SymbolicRepresentationCollection.__wrap(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Parse IFC file and extract symbolic representations (Plan,
     * Annotation, FootPrint, Axis). These are 2D curves used for
     * architectural drawings instead of sectioning 3D geometry.
     *
     * This standalone entry point detects an RTC frame from the whole source.
     * Use `parseSymbolicRepresentationsInFrame` when the symbols accompany
     * meshes produced by a streaming pre-pass or federation override.
     *
     * Example:
     * ```javascript
     * const api = new IfcAPI();
     * const symbols = api.parseSymbolicRepresentations(ifcData);
     * console.log('Found', symbols.totalCount, 'symbolic items');
     * for (let i = 0; i < symbols.polylineCount; i++) {
     *   const polyline = symbols.getPolyline(i);
     *   console.log('Polyline for', polyline.ifcType, ':', polyline.points);
     * }
     * ```
     * @param {string} content
     * @returns {SymbolicRepresentationCollection}
     */
    parseSymbolicRepresentations(content) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const ptr0 = passStringToWasm0(content, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            const len0 = WASM_VECTOR_LEN;
            wasm.ifcapi_parseSymbolicRepresentations(retptr, this.__wbg_ptr, ptr0, len0);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return SymbolicRepresentationCollection.__wrap(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Like [`IfcAPI::process_geometry_batch`] but reads the source bytes held by
     * [`IfcAPI::set_source_bytes`] instead of taking `data`. Byte-for-byte
     * identical output — it delegates to the legacy twin with the held slice.
     * @param {Uint32Array | number[]} jobs_flat
     * @param {number} unit_scale
     * @param {number} rtc_x
     * @param {number} rtc_y
     * @param {number} rtc_z
     * @param {boolean} needs_shift
     * @param {Uint32Array | number[]} void_keys
     * @param {Uint32Array | number[]} void_counts
     * @param {Uint32Array | number[]} void_values
     * @param {Uint32Array | number[]} style_ids
     * @param {Uint8Array | number[]} style_colors
     * @param {number | null} [plane_angle_to_radians]
     * @param {Uint32Array | number[] | null} [material_element_ids]
     * @param {Uint32Array | number[] | null} [material_color_counts]
     * @param {Uint8Array | number[] | null} [material_colors_rgba]
     * @returns {MeshCollection}
     */
    processGeometryBatchFromSource(jobs_flat, unit_scale, rtc_x, rtc_y, rtc_z, needs_shift, void_keys, void_counts, void_values, style_ids, style_colors, plane_angle_to_radians, material_element_ids, material_color_counts, material_colors_rgba) {
        const val10 = +unit_scale;
        const val11 = +rtc_x;
        const val12 = +rtc_y;
        const val13 = +rtc_z;
        const val14 = +needs_shift;
        const val15 = +(isLikeNone(plane_angle_to_radians) ? 0 : plane_angle_to_radians);
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8;
        try {
            ptr0 = passArray32ToWasm0(jobs_flat, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(void_keys, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArray32ToWasm0(void_counts, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArray32ToWasm0(void_values, wasm.__wbindgen_export);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArray32ToWasm0(style_ids, wasm.__wbindgen_export);
            len4 = WASM_VECTOR_LEN;
            ptr5 = passArray8ToWasm0(style_colors, wasm.__wbindgen_export);
            len5 = WASM_VECTOR_LEN;
            ptr6 = isLikeNone(material_element_ids) ? 0 : passArray32ToWasm0(material_element_ids, wasm.__wbindgen_export);
            len6 = WASM_VECTOR_LEN;
            ptr7 = isLikeNone(material_color_counts) ? 0 : passArray32ToWasm0(material_color_counts, wasm.__wbindgen_export);
            len7 = WASM_VECTOR_LEN;
            ptr8 = isLikeNone(material_colors_rgba) ? 0 : passArray8ToWasm0(material_colors_rgba, wasm.__wbindgen_export);
            len8 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr8) { wasm.__wbindgen_export3(ptr8, len8 * 1, 1); }
            if (ptr7) { wasm.__wbindgen_export3(ptr7, len7 * 4, 4); }
            if (ptr6) { wasm.__wbindgen_export3(ptr6, len6 * 4, 4); }
            if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 1, 1); }
            if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
            if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.ifcapi_processGeometryBatchFromSource(this.__wbg_ptr, ptr0, len0, val10, val11, val12, val13, val14, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, !isLikeNone(plane_angle_to_radians), val15, ptr6, len6, ptr7, len7, ptr8, len8);
        return MeshCollection.__wrap(ret);
    }
    /**
     * Like [`IfcAPI::process_geometry_batch`] but collates the batch's meshes
     * into a GPU-instancing shard (IFNS wire format) instead of a flat
     * MeshCollection. Repeated geometry collapses to one template + per-
     * occurrence transforms; non-instanceable meshes ride as flat singleton
     * templates so nothing is dropped. The shard stays in the producer-native
     * (IFC Z-up) frame — the renderer composes the constant Z-up→Y-up swap at
     * upload. Each batch shard renders independently: affinity routing already
     * co-locates identical geometry on one worker, so per-batch collation
     * captures ~all the dedup and no cross-batch merge is needed. Returns empty
     * bytes only when the batch produced zero non-empty meshes.
     * @param {Uint8Array | number[]} data
     * @param {Uint32Array | number[]} jobs_flat
     * @param {number} unit_scale
     * @param {number} rtc_x
     * @param {number} rtc_y
     * @param {number} rtc_z
     * @param {boolean} needs_shift
     * @param {Uint32Array | number[]} void_keys
     * @param {Uint32Array | number[]} void_counts
     * @param {Uint32Array | number[]} void_values
     * @param {Uint32Array | number[]} style_ids
     * @param {Uint8Array | number[]} style_colors
     * @param {number | null} [plane_angle_to_radians]
     * @param {Uint32Array | number[] | null} [material_element_ids]
     * @param {Uint32Array | number[] | null} [material_color_counts]
     * @param {Uint8Array | number[] | null} [material_colors_rgba]
     * @returns {Uint8Array}
     */
    processGeometryBatchInstanced(data, jobs_flat, unit_scale, rtc_x, rtc_y, rtc_z, needs_shift, void_keys, void_counts, void_values, style_ids, style_colors, plane_angle_to_radians, material_element_ids, material_color_counts, material_colors_rgba) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val11 = +unit_scale;
            const val12 = +rtc_x;
            const val13 = +rtc_y;
            const val14 = +rtc_z;
            const val15 = +needs_shift;
            const val16 = +(isLikeNone(plane_angle_to_radians) ? 0 : plane_angle_to_radians);
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8, ptr9, len9;
            try {
                ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArray32ToWasm0(jobs_flat, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArray32ToWasm0(void_keys, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArray32ToWasm0(void_counts, wasm.__wbindgen_export);
                len3 = WASM_VECTOR_LEN;
                ptr4 = passArray32ToWasm0(void_values, wasm.__wbindgen_export);
                len4 = WASM_VECTOR_LEN;
                ptr5 = passArray32ToWasm0(style_ids, wasm.__wbindgen_export);
                len5 = WASM_VECTOR_LEN;
                ptr6 = passArray8ToWasm0(style_colors, wasm.__wbindgen_export);
                len6 = WASM_VECTOR_LEN;
                ptr7 = isLikeNone(material_element_ids) ? 0 : passArray32ToWasm0(material_element_ids, wasm.__wbindgen_export);
                len7 = WASM_VECTOR_LEN;
                ptr8 = isLikeNone(material_color_counts) ? 0 : passArray32ToWasm0(material_color_counts, wasm.__wbindgen_export);
                len8 = WASM_VECTOR_LEN;
                ptr9 = isLikeNone(material_colors_rgba) ? 0 : passArray8ToWasm0(material_colors_rgba, wasm.__wbindgen_export);
                len9 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr9) { wasm.__wbindgen_export3(ptr9, len9 * 1, 1); }
                if (ptr8) { wasm.__wbindgen_export3(ptr8, len8 * 4, 4); }
                if (ptr7) { wasm.__wbindgen_export3(ptr7, len7 * 4, 4); }
                if (ptr6) { wasm.__wbindgen_export3(ptr6, len6 * 1, 1); }
                if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 4, 4); }
                if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
                if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 1, 1); }
                throw e;
            }
            wasm.ifcapi_processGeometryBatchInstanced(retptr, this.__wbg_ptr, ptr0, len0, ptr1, len1, val11, val12, val13, val14, val15, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, !isLikeNone(plane_angle_to_radians), val16, ptr7, len7, ptr8, len8, ptr9, len9);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v17 = getArrayU8FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 1, 1);
            return v17;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Like [`IfcAPI::process_geometry_batch_partitioned`] but reads the source
     * bytes held by [`IfcAPI::set_source_bytes`] instead of taking `data`.
     * Byte-for-byte identical output — it delegates to the legacy twin.
     * @param {Uint32Array | number[]} jobs_flat
     * @param {number} unit_scale
     * @param {number} rtc_x
     * @param {number} rtc_y
     * @param {number} rtc_z
     * @param {boolean} needs_shift
     * @param {Uint32Array | number[]} void_keys
     * @param {Uint32Array | number[]} void_counts
     * @param {Uint32Array | number[]} void_values
     * @param {Uint32Array | number[]} style_ids
     * @param {Uint8Array | number[]} style_colors
     * @param {number | null} [plane_angle_to_radians]
     * @param {Uint32Array | number[] | null} [material_element_ids]
     * @param {Uint32Array | number[] | null} [material_color_counts]
     * @param {Uint8Array | number[] | null} [material_colors_rgba]
     * @returns {PartitionedBatch}
     */
    processGeometryBatchPartitionedFromSource(jobs_flat, unit_scale, rtc_x, rtc_y, rtc_z, needs_shift, void_keys, void_counts, void_values, style_ids, style_colors, plane_angle_to_radians, material_element_ids, material_color_counts, material_colors_rgba) {
        const val10 = +unit_scale;
        const val11 = +rtc_x;
        const val12 = +rtc_y;
        const val13 = +rtc_z;
        const val14 = +needs_shift;
        const val15 = +(isLikeNone(plane_angle_to_radians) ? 0 : plane_angle_to_radians);
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8;
        try {
            ptr0 = passArray32ToWasm0(jobs_flat, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(void_keys, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArray32ToWasm0(void_counts, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArray32ToWasm0(void_values, wasm.__wbindgen_export);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArray32ToWasm0(style_ids, wasm.__wbindgen_export);
            len4 = WASM_VECTOR_LEN;
            ptr5 = passArray8ToWasm0(style_colors, wasm.__wbindgen_export);
            len5 = WASM_VECTOR_LEN;
            ptr6 = isLikeNone(material_element_ids) ? 0 : passArray32ToWasm0(material_element_ids, wasm.__wbindgen_export);
            len6 = WASM_VECTOR_LEN;
            ptr7 = isLikeNone(material_color_counts) ? 0 : passArray32ToWasm0(material_color_counts, wasm.__wbindgen_export);
            len7 = WASM_VECTOR_LEN;
            ptr8 = isLikeNone(material_colors_rgba) ? 0 : passArray8ToWasm0(material_colors_rgba, wasm.__wbindgen_export);
            len8 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr8) { wasm.__wbindgen_export3(ptr8, len8 * 1, 1); }
            if (ptr7) { wasm.__wbindgen_export3(ptr7, len7 * 4, 4); }
            if (ptr6) { wasm.__wbindgen_export3(ptr6, len6 * 4, 4); }
            if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 1, 1); }
            if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
            if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.ifcapi_processGeometryBatchPartitionedFromSource(this.__wbg_ptr, ptr0, len0, val10, val11, val12, val13, val14, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, !isLikeNone(plane_angle_to_radians), val15, ptr6, len6, ptr7, len7, ptr8, len8);
        return PartitionedBatch.__wrap(ret);
    }
    /**
     * `processGeometryBatchPartitionedFromSource` over the sparse arena.
     * @param {Uint32Array | number[]} jobs_flat
     * @param {number} unit_scale
     * @param {number} rtc_x
     * @param {number} rtc_y
     * @param {number} rtc_z
     * @param {boolean} needs_shift
     * @param {Uint32Array | number[]} void_keys
     * @param {Uint32Array | number[]} void_counts
     * @param {Uint32Array | number[]} void_values
     * @param {Uint32Array | number[]} style_ids
     * @param {Uint8Array | number[]} style_colors
     * @param {number | null} [plane_angle_to_radians]
     * @param {Uint32Array | number[] | null} [material_element_ids]
     * @param {Uint32Array | number[] | null} [material_color_counts]
     * @param {Uint8Array | number[] | null} [material_colors_rgba]
     * @returns {PartitionedBatch}
     */
    processGeometryBatchPartitionedSparse(jobs_flat, unit_scale, rtc_x, rtc_y, rtc_z, needs_shift, void_keys, void_counts, void_values, style_ids, style_colors, plane_angle_to_radians, material_element_ids, material_color_counts, material_colors_rgba) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val10 = +unit_scale;
            const val11 = +rtc_x;
            const val12 = +rtc_y;
            const val13 = +rtc_z;
            const val14 = +needs_shift;
            const val15 = +(isLikeNone(plane_angle_to_radians) ? 0 : plane_angle_to_radians);
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8;
            try {
                ptr0 = passArray32ToWasm0(jobs_flat, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArray32ToWasm0(void_keys, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArray32ToWasm0(void_counts, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArray32ToWasm0(void_values, wasm.__wbindgen_export);
                len3 = WASM_VECTOR_LEN;
                ptr4 = passArray32ToWasm0(style_ids, wasm.__wbindgen_export);
                len4 = WASM_VECTOR_LEN;
                ptr5 = passArray8ToWasm0(style_colors, wasm.__wbindgen_export);
                len5 = WASM_VECTOR_LEN;
                ptr6 = isLikeNone(material_element_ids) ? 0 : passArray32ToWasm0(material_element_ids, wasm.__wbindgen_export);
                len6 = WASM_VECTOR_LEN;
                ptr7 = isLikeNone(material_color_counts) ? 0 : passArray32ToWasm0(material_color_counts, wasm.__wbindgen_export);
                len7 = WASM_VECTOR_LEN;
                ptr8 = isLikeNone(material_colors_rgba) ? 0 : passArray8ToWasm0(material_colors_rgba, wasm.__wbindgen_export);
                len8 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr8) { wasm.__wbindgen_export3(ptr8, len8 * 1, 1); }
                if (ptr7) { wasm.__wbindgen_export3(ptr7, len7 * 4, 4); }
                if (ptr6) { wasm.__wbindgen_export3(ptr6, len6 * 4, 4); }
                if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 1, 1); }
                if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
                if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
                throw e;
            }
            wasm.ifcapi_processGeometryBatchPartitionedSparse(retptr, this.__wbg_ptr, ptr0, len0, val10, val11, val12, val13, val14, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, !isLikeNone(plane_angle_to_radians), val15, ptr6, len6, ptr7, len7, ptr8, len8);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return PartitionedBatch.__wrap(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Produce a batch ONCE and PARTITION it (the instanced-ONLY path): opaque
     * ordinary occurrences (colour alpha >= 0.99 AND geometry_class == 0) are
     * collated into the instanced shard; everything else (transparent glass,
     * type-product geometry) goes to the flat MeshCollection. Each mesh takes
     * exactly ONE route, so produce_batch runs once (no emit-both 2× meshing)
     * and the renderer draws opaque occurrences via instancing instead of flat.
     * Partition mirrors the renderer gates: INSTANCED_ALPHA_CUTOFF (0.99 =
     * OPAQUE_ALPHA_CUTOFF) for transparency, geometry_class for the Model/Types
     * split.
     *
     * NOTE: the renderer must be instanced-feature-complete (picking / selection
     * / lens overlays on instanced geometry) before the worker calls this in
     * place of processGeometryBatch — otherwise those features break for the
     * opaque bulk. See the instanced-only follow-ups.
     * @param {Uint8Array | number[]} data
     * @param {Uint32Array | number[]} jobs_flat
     * @param {number} unit_scale
     * @param {number} rtc_x
     * @param {number} rtc_y
     * @param {number} rtc_z
     * @param {boolean} needs_shift
     * @param {Uint32Array | number[]} void_keys
     * @param {Uint32Array | number[]} void_counts
     * @param {Uint32Array | number[]} void_values
     * @param {Uint32Array | number[]} style_ids
     * @param {Uint8Array | number[]} style_colors
     * @param {number | null} [plane_angle_to_radians]
     * @param {Uint32Array | number[] | null} [material_element_ids]
     * @param {Uint32Array | number[] | null} [material_color_counts]
     * @param {Uint8Array | number[] | null} [material_colors_rgba]
     * @returns {PartitionedBatch}
     */
    processGeometryBatchPartitioned(data, jobs_flat, unit_scale, rtc_x, rtc_y, rtc_z, needs_shift, void_keys, void_counts, void_values, style_ids, style_colors, plane_angle_to_radians, material_element_ids, material_color_counts, material_colors_rgba) {
        const val11 = +unit_scale;
        const val12 = +rtc_x;
        const val13 = +rtc_y;
        const val14 = +rtc_z;
        const val15 = +needs_shift;
        const val16 = +(isLikeNone(plane_angle_to_radians) ? 0 : plane_angle_to_radians);
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8, ptr9, len9;
        try {
            ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(jobs_flat, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArray32ToWasm0(void_keys, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArray32ToWasm0(void_counts, wasm.__wbindgen_export);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArray32ToWasm0(void_values, wasm.__wbindgen_export);
            len4 = WASM_VECTOR_LEN;
            ptr5 = passArray32ToWasm0(style_ids, wasm.__wbindgen_export);
            len5 = WASM_VECTOR_LEN;
            ptr6 = passArray8ToWasm0(style_colors, wasm.__wbindgen_export);
            len6 = WASM_VECTOR_LEN;
            ptr7 = isLikeNone(material_element_ids) ? 0 : passArray32ToWasm0(material_element_ids, wasm.__wbindgen_export);
            len7 = WASM_VECTOR_LEN;
            ptr8 = isLikeNone(material_color_counts) ? 0 : passArray32ToWasm0(material_color_counts, wasm.__wbindgen_export);
            len8 = WASM_VECTOR_LEN;
            ptr9 = isLikeNone(material_colors_rgba) ? 0 : passArray8ToWasm0(material_colors_rgba, wasm.__wbindgen_export);
            len9 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr9) { wasm.__wbindgen_export3(ptr9, len9 * 1, 1); }
            if (ptr8) { wasm.__wbindgen_export3(ptr8, len8 * 4, 4); }
            if (ptr7) { wasm.__wbindgen_export3(ptr7, len7 * 4, 4); }
            if (ptr6) { wasm.__wbindgen_export3(ptr6, len6 * 1, 1); }
            if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 4, 4); }
            if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
            if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.ifcapi_processGeometryBatchPartitioned(this.__wbg_ptr, ptr0, len0, ptr1, len1, val11, val12, val13, val14, val15, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, !isLikeNone(plane_angle_to_radians), val16, ptr7, len7, ptr8, len8, ptr9, len9);
        return PartitionedBatch.__wrap(ret);
    }
    /**
     * `processGeometryBatchFromSource` over the sparse arena.
     * @param {Uint32Array | number[]} jobs_flat
     * @param {number} unit_scale
     * @param {number} rtc_x
     * @param {number} rtc_y
     * @param {number} rtc_z
     * @param {boolean} needs_shift
     * @param {Uint32Array | number[]} void_keys
     * @param {Uint32Array | number[]} void_counts
     * @param {Uint32Array | number[]} void_values
     * @param {Uint32Array | number[]} style_ids
     * @param {Uint8Array | number[]} style_colors
     * @param {number | null} [plane_angle_to_radians]
     * @param {Uint32Array | number[] | null} [material_element_ids]
     * @param {Uint32Array | number[] | null} [material_color_counts]
     * @param {Uint8Array | number[] | null} [material_colors_rgba]
     * @returns {MeshCollection}
     */
    processGeometryBatchSparse(jobs_flat, unit_scale, rtc_x, rtc_y, rtc_z, needs_shift, void_keys, void_counts, void_values, style_ids, style_colors, plane_angle_to_radians, material_element_ids, material_color_counts, material_colors_rgba) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val10 = +unit_scale;
            const val11 = +rtc_x;
            const val12 = +rtc_y;
            const val13 = +rtc_z;
            const val14 = +needs_shift;
            const val15 = +(isLikeNone(plane_angle_to_radians) ? 0 : plane_angle_to_radians);
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8;
            try {
                ptr0 = passArray32ToWasm0(jobs_flat, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArray32ToWasm0(void_keys, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArray32ToWasm0(void_counts, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArray32ToWasm0(void_values, wasm.__wbindgen_export);
                len3 = WASM_VECTOR_LEN;
                ptr4 = passArray32ToWasm0(style_ids, wasm.__wbindgen_export);
                len4 = WASM_VECTOR_LEN;
                ptr5 = passArray8ToWasm0(style_colors, wasm.__wbindgen_export);
                len5 = WASM_VECTOR_LEN;
                ptr6 = isLikeNone(material_element_ids) ? 0 : passArray32ToWasm0(material_element_ids, wasm.__wbindgen_export);
                len6 = WASM_VECTOR_LEN;
                ptr7 = isLikeNone(material_color_counts) ? 0 : passArray32ToWasm0(material_color_counts, wasm.__wbindgen_export);
                len7 = WASM_VECTOR_LEN;
                ptr8 = isLikeNone(material_colors_rgba) ? 0 : passArray8ToWasm0(material_colors_rgba, wasm.__wbindgen_export);
                len8 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr8) { wasm.__wbindgen_export3(ptr8, len8 * 1, 1); }
                if (ptr7) { wasm.__wbindgen_export3(ptr7, len7 * 4, 4); }
                if (ptr6) { wasm.__wbindgen_export3(ptr6, len6 * 4, 4); }
                if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 1, 1); }
                if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
                if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
                throw e;
            }
            wasm.ifcapi_processGeometryBatchSparse(retptr, this.__wbg_ptr, ptr0, len0, val10, val11, val12, val13, val14, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, !isLikeNone(plane_angle_to_radians), val15, ptr6, len6, ptr7, len7, ptr8, len8);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return MeshCollection.__wrap(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Process geometry for a subset of pre-scanned entities → flat
     * MeshCollection. Takes raw bytes + pre-pass data from buildPrePassOnce.
     * Thin wrapper over [`IfcAPI::produce_batch`]; converts each produced mesh
     * to MeshDataJs (the IFC Z-up→WebGL Y-up rotation with preserved winding happens
     * there). Flat indices preserve source order through this proper rotation.
     * @param {Uint8Array | number[]} data
     * @param {Uint32Array | number[]} jobs_flat
     * @param {number} unit_scale
     * @param {number} rtc_x
     * @param {number} rtc_y
     * @param {number} rtc_z
     * @param {boolean} needs_shift
     * @param {Uint32Array | number[]} void_keys
     * @param {Uint32Array | number[]} void_counts
     * @param {Uint32Array | number[]} void_values
     * @param {Uint32Array | number[]} style_ids
     * @param {Uint8Array | number[]} style_colors
     * @param {number | null} [plane_angle_to_radians]
     * @param {Uint32Array | number[] | null} [material_element_ids]
     * @param {Uint32Array | number[] | null} [material_color_counts]
     * @param {Uint8Array | number[] | null} [material_colors_rgba]
     * @returns {MeshCollection}
     */
    processGeometryBatch(data, jobs_flat, unit_scale, rtc_x, rtc_y, rtc_z, needs_shift, void_keys, void_counts, void_values, style_ids, style_colors, plane_angle_to_radians, material_element_ids, material_color_counts, material_colors_rgba) {
        const val11 = +unit_scale;
        const val12 = +rtc_x;
        const val13 = +rtc_y;
        const val14 = +rtc_z;
        const val15 = +needs_shift;
        const val16 = +(isLikeNone(plane_angle_to_radians) ? 0 : plane_angle_to_radians);
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8, ptr9, len9;
        try {
            ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(jobs_flat, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArray32ToWasm0(void_keys, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArray32ToWasm0(void_counts, wasm.__wbindgen_export);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArray32ToWasm0(void_values, wasm.__wbindgen_export);
            len4 = WASM_VECTOR_LEN;
            ptr5 = passArray32ToWasm0(style_ids, wasm.__wbindgen_export);
            len5 = WASM_VECTOR_LEN;
            ptr6 = passArray8ToWasm0(style_colors, wasm.__wbindgen_export);
            len6 = WASM_VECTOR_LEN;
            ptr7 = isLikeNone(material_element_ids) ? 0 : passArray32ToWasm0(material_element_ids, wasm.__wbindgen_export);
            len7 = WASM_VECTOR_LEN;
            ptr8 = isLikeNone(material_color_counts) ? 0 : passArray32ToWasm0(material_color_counts, wasm.__wbindgen_export);
            len8 = WASM_VECTOR_LEN;
            ptr9 = isLikeNone(material_colors_rgba) ? 0 : passArray8ToWasm0(material_colors_rgba, wasm.__wbindgen_export);
            len9 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr9) { wasm.__wbindgen_export3(ptr9, len9 * 1, 1); }
            if (ptr8) { wasm.__wbindgen_export3(ptr8, len8 * 4, 4); }
            if (ptr7) { wasm.__wbindgen_export3(ptr7, len7 * 4, 4); }
            if (ptr6) { wasm.__wbindgen_export3(ptr6, len6 * 1, 1); }
            if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 4, 4); }
            if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
            if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.ifcapi_processGeometryBatch(this.__wbg_ptr, ptr0, len0, ptr1, len1, val11, val12, val13, val14, val15, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, !isLikeNone(plane_angle_to_radians), val16, ptr7, len7, ptr8, len8, ptr9, len9);
        return MeshCollection.__wrap(ret);
    }
    /**
     * Resolve styled-item spans against the installed source and entity index.
     * @param {Uint32Array | number[]} spans
     * @returns {any}
     */
    resolveStyledItemsShardFromSource(spans) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const ptr0 = passArray32ToWasm0(spans, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.ifcapi_resolveStyledItemsShardFromSource(retptr, this.__wbg_ptr, ptr0, len0);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return takeFromExternrefTable0(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Sharded pre-pass: resolve ONE contiguous (file-ordered) slice of the
     * styled-item span list on this worker, against the entity index installed
     * by `setEntityIndex`. Returns raw resolved maps as flat columns:
     * `{ orphanIds, orphanColors (f32 rgba per id), geomIds, geomColors,
     * geomFinishes }`, where `geomFinishes` is the #5582 `[metallic,
     * roughness]` pair per `geomIds` entry (NaN when unauthored), from
     * `resolve_geometry_finishes` over this slice.
     * The host merges shard results IN SHARD ORDER with first-wins per
     * geometry id, reproducing the serial resolver's file-order precedence,
     * then hands the merged columns to `finalizePrepassStyles`.
     * `spans` is `[id, start, len]` triples.
     * @param {Uint8Array | number[]} data
     * @param {Uint32Array | number[]} spans
     * @returns {any}
     */
    resolveStyledItemsShard(data, spans) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            let ptr0, len0, ptr1, len1;
            try {
                ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArray32ToWasm0(spans, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 1, 1); }
                throw e;
            }
            wasm.ifcapi_resolveStyledItemsShard(retptr, this.__wbg_ptr, ptr0, len0, ptr1, len1);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return takeFromExternrefTable0(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Fast entity scanning from raw bytes (avoids TextDecoder.decode on JS side).
     * Accepts Uint8Array directly — saves ~2-5s for 487MB files by skipping
     * JS string creation and UTF-16→UTF-8 conversion.
     *
     * Carries the same `oversizedIdCount` / `malformedRecordCount` array
     * properties as `scanEntitiesFast` (#7393).
     * @param {Uint8Array | number[]} data
     * @returns {any}
     */
    scanEntitiesFastBytes(data) {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.ifcapi_scanEntitiesFastBytes(this.__wbg_ptr, ptr0, len0);
        return ret;
    }
    /**
     * Fast entity scanning using SIMD-accelerated Rust scanner
     * Returns array of entity references for data model parsing
     * Much faster than TypeScript byte-by-byte scanning (5-10x speedup)
     *
     * The returned array also carries two own properties describing what the
     * scan refused (#7393): `oversizedIdCount` (records skipped because their
     * express id does not fit u32, #3395) and `malformedRecordCount` (0 or 1:
     * whether a record was dropped for having no terminating `;`, #3695).
     * @param {string} content
     * @returns {any}
     */
    scanEntitiesFast(content) {
        const ptr0 = passStringToWasm0(content, wasm.__wbindgen_export, wasm.__wbindgen_export2);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.ifcapi_scanEntitiesFast(this.__wbg_ptr, ptr0, len0);
        return ret;
    }
    /**
     * Scan a shard of the source installed by `setSourceBytes`.
     * @param {number} start
     * @param {number} end
     * @returns {any}
     */
    scanEntityIndexShardFromSource(start, end) {
        const ret = wasm.ifcapi_scanEntityIndexShardFromSource(this.__wbg_ptr, start, end);
        return ret;
    }
    /**
     * SPIKE (sharded pre-pass): scan the entity index over a single byte range.
     *
     * Each idle browser geometry worker calls this on its `[range_start,
     * range_end)` shard; the main thread stitches the returned columns into the
     * full entity index (byte-identical to the single-threaded
     * `build_entity_index`) by binary-searching each shard for the previous
     * shard's `handoff`. Delegates to
     * `ifc_lite_processing::scan_shard_classified_with_refusals` — a
     * separately-maintained loop over the same `EntityScanner` primitive as
     * `scan_shard` (the one the native `build_entity_index_parallel` fans across
     * cores), plus a per-record class column this sharded path also needs. The
     * two loops' records/handoff are kept in parity by a dedicated test
     * (`rust/processing/tests/issue_2053_shard_scan_parity.rs`), not by
     * delegation — edit one without the other and that test catches the drift.
     *
     * Byte offsets returned are GLOBAL (relative to file start), so the
     * `ids`/`starts`/`lengths`/`classes` columns concatenate without
     * rewriting; `typeIndices` index a per-shard `typeStrings` table, so a
     * stitch remaps them. Returns a plain object:
     *   `{ ids: Uint32Array, starts: Uint32Array, lengths: Uint32Array,
     *      classes: Uint8Array, handoff: number,
     *      oversizedIdStarts: Uint32Array, malformedStarts: Uint32Array,
     *      typeIndices?: Uint16Array, typeStrings?: string[] }`
     * where `typeIndices` / `typeStrings` carry scan-time interned STEP type
     * names, present only when `with_types` is `true` (the out-of-core sparse
     * pre-pass needs them; the whole-file sharded load does not pay for them)
     * and omitted if a shard exceeds 65,536 distinct keywords, `classes`
     * is the parallel per-record prepass class byte
     * (`PREPASS_CLASS_*`: named code in the low bits plus the geometry-job /
     * type-candidate flags) the host filters on to rebuild pre-pass span
     * lists, and `handoff` is the global start of the first entity at/after
     * `range_end` (the next shard's first real entity), or `-1` at EOF.
     *
     * `oversizedIdStarts` carries the global start byte of every record this
     * shard refused for an express id above `u32::MAX` (#3395). Offsets, not
     * a count, and deliberately NOT reported from here: a shard begins at an
     * arbitrary byte, so it can start inside a quoted value and refuse a
     * string literal shaped like `#4294967297=IFCWALL(` — text no file
     * declared. Reporting per shard would warn "skipped N records" on a file
     * that is fine. The host's stitch keeps only the offsets at/after the
     * retained boundary it computed for this shard and reports once, which is
     * what makes the number attributable to a record the stitch retained
     * (#3430).
     * @param {Uint8Array | number[]} data
     * @param {number} range_start
     * @param {number} range_end
     * @param {boolean | null} [with_types]
     * @returns {any}
     */
    scanEntityIndexShard(data, range_start, range_end, with_types) {
        const val2 = +range_start;
        const val3 = +range_end;
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.ifcapi_scanEntityIndexShard(this.__wbg_ptr, ptr0, len0, val2, val3, isLikeNone(with_types) ? 0xFFFFFF : with_types ? 1 : 0);
        return ret;
    }
    /**
     * Fast geometry-only entity scanning
     * Scans only entities that have geometry, skipping 99% of non-geometry entities
     * Returns array of geometry entity references for parallel processing
     * Much faster than scanning all entities (3x speedup for large files)
     * @param {string} content
     * @returns {any}
     */
    scanGeometryEntitiesFast(content) {
        const ptr0 = passStringToWasm0(content, wasm.__wbindgen_export, wasm.__wbindgen_export2);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.ifcapi_scanGeometryEntitiesFast(this.__wbg_ptr, ptr0, len0);
        return ret;
    }
    /**
     * Enable or disable per-entity geometry fingerprinting in
     * `processGeometryBatch`, used by the viewer's revision-diff feature.
     *
     * Pass a positive `tolerance` (metres) to enable — the quantization grid
     * positions snap to (larger tolerates more float noise, smaller catches
     * finer edits; below the `f32` precision floor of model-local coordinates,
     * ~1 mm, mostly hashes noise). Finer than
     * `ifc_lite_geometry::MIN_GEOM_HASH_TOLERANCE` (1e-6 m) is clamped up to it
     * — see that constant's doc for why (an `i128` overflow surface, not a
     * precision win). `null`/`undefined`/non-positive disables. Default: off.
     * @param {number | null} [tolerance]
     */
    setComputeGeometryHashes(tolerance) {
        wasm.ifcapi_setComputeGeometryHashes(this.__wbg_ptr, !isLikeNone(tolerance), isLikeNone(tolerance) ? 0 : tolerance);
    }
    /**
     * Ask the serial streaming pre-pass to also emit
     * `{ type: "sparse-facts", preamble, inverseTargets, inverseReferrers }`
     * right after its `entity-index` event. The event carries `unsupported`
     * (a reason) instead when the file cannot be meshed from a sparse arena:
     * the host then keeps its workers on the whole-file path.
     * @param {boolean} on
     */
    setEmitSparseFacts(on) {
        wasm.ifcapi_setEmitSparseFacts(this.__wbg_ptr, on);
    }
    /**
     * Populate `cached_entity_index` from pre-extracted column arrays.
     *
     * Used by the streaming pre-pass to share its already-built entity
     * index across worker realms via SAB-backed Uint32Arrays — every
     * process worker would otherwise re-scan the entire file in
     * `processGeometryBatch`'s lazy build path (~5 s on a 1 GB IFC),
     * even though the pre-pass worker built the same index minutes
     * earlier.
     *
     * Adopts the three binding-owned columns into a compact [`ColumnarEntityIndex`]
     * (sorted `u32` columns + binary search) instead of a per-worker
     * `FxHashMap` — ~229 MB vs ~436 MB on a 19.1 M-entity model (#1682).
     * [`ColumnarEntityIndex::from_owned_columns`] verifies the id ordering once
     * (O(n)) and only argsorts if the producer did not emit sorted columns.
     *
     * `lengths[i]` is the byte length of entity `ids[i]`, so lookup returns
     * `(start, start + length)` to match the existing `(start, end)` layout.
     *
     * Idempotent in the sense that repeated calls REPLACE the cache —
     * supports the parser-worker pattern of reusing one IfcAPI across
     * multiple loads with different files.
     *
     * Throws when the three columns disagree in length. Every call is a
     * content swap, a rejected one included: the previous file's index,
     * content-scoped caches and pipeline diagnostics are dropped before the
     * error is raised, and a rejected or empty index leaves no index, so the
     * next batch scans the bytes it is given.
     * @param {Uint32Array | number[]} ids
     * @param {Uint32Array | number[]} starts
     * @param {Uint32Array | number[]} lengths
     */
    setEntityIndex(ids, starts, lengths) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            let ptr0, len0, ptr1, len1, ptr2, len2;
            try {
                ptr0 = passArray32ToWasm0(ids, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArray32ToWasm0(starts, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArray32ToWasm0(lengths, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
                throw e;
            }
            wasm.ifcapi_setEntityIndex(retptr, this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeFromExternrefTable0(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Arm the global instance plan for this load. `source_ids` and `counts`
     * are the pre-pass columns' `mappedInstancePlan` and
     * `mappedInstanceCounts` (model-wide `IfcMappedItem` count per source);
     * only sources at or above the instancing gate are kept. Mismatched
     * lengths disarm the plan, which leaves the per-batch decision in charge.
     * Installed after `setEntityIndex`, which clears it on a content swap.
     * Arming starts the plan over, key plan included: call `addGlobalKeyPlan` after it.
     * @param {Uint32Array | number[]} source_ids
     * @param {Uint32Array | number[]} counts
     */
    setGlobalInstancePlan(source_ids, counts) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray32ToWasm0(source_ids, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(counts, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.ifcapi_setGlobalInstancePlan(this.__wbg_ptr, ptr0, len0, ptr1, len1);
    }
    /**
     * Plan content keys in the streaming pre-pass of THIS instance: emit a
     * `global-key-plan` event before the first dispatch (the first wave's
     * counts), each job's `planIndex` with its chunk, and a closing
     * `global-key-plan-complete` event with the final counts. The jobs are hashed
     * in doubling stages, so the first wave dispatches before the rest is
     * hashed. A model with more than 200,000 occurrence jobs is not planned:
     * its jobs are emitted as with key planning off, and its `prepass-columns`
     * event carries `globalPlanSkipped: "job-cap"`. Off by default; off leaves
     * the pre-pass events unchanged.
     * @param {boolean} on
     */
    setGlobalKeyPlanning(on) {
        wasm.ifcapi_setGlobalKeyPlanning(this.__wbg_ptr, on);
    }
    /**
     * Select GPU tessellation classes by IFGP v1 kind bit. An element with any
     * excluded solid stays on the normal CPU load path in its entirety.
     * @param {number} mask
     */
    setGpuParametricClassMask(mask) {
        wasm.ifcapi_setGpuParametricClassMask(this.__wbg_ptr, mask);
    }
    /**
     * Enable or disable opt-in `IFGP` binary GPU parametric descriptor emission
     * for standalone extrusions and sweeps (`IfcExtrudedAreaSolid`,
     * `IfcSweptDiskSolid`, `IfcRevolvedAreaSolid`, `IfcSurfaceCurveSweptAreaSolid`).
     * Default is `false` (CPU meshing byte-identical to prior releases).
     * @param {boolean} enabled
     */
    setGpuParametricEnabled(enabled) {
        wasm.ifcapi_setGpuParametricEnabled(this.__wbg_ptr, enabled);
    }
    /**
     * Install the pre-computed set of type ids that an `IfcRelDefinesByType`
     * instantiates (#957 follow-up), so the worker's first type-product batch
     * skips the full-file walk once both precomputed sets are installed. Same injection contract as [`Self::set_referenced_repmaps`].
     * @param {Uint32Array | number[]} ids
     */
    setInstantiatedTypeIds(ids) {
        const ptr0 = passArray32ToWasm0(ids, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.ifcapi_setInstantiatedTypeIds(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * Install the pre-computed #1623 Phase 3 don't-bake plan: the flat list of
     * `IfcRepresentationMap` ids that an `IfcMappedItem` instantiates >= 2 times.
     * The streaming pre-pass tallies it in the SAME scan that builds the referenced-
     * repmap set and ships the id
     * list here. The batch path arms its router with it (batch-local template mode),
     * so a repeated single-solid mapped source materializes ONCE per batch and the
     * rest ride as instances in the IFNS shard.
     *
     * Same injection contract as [`Self::set_referenced_repmaps`]: installed after
     * `setEntityIndex` (which clears it on content swap), and a no-op absence leaves
     * the batch path materializing every occurrence (byte-identical). Each id is
     * stored as `(2, id)` — the batch-local router only needs the eligibility set
     * (count >= 2); the min-id template slot is unused in batch-local mode.
     * @param {Uint32Array | number[]} source_ids
     */
    setMappedInstancePlan(source_ids) {
        const ptr0 = passArray32ToWasm0(source_ids, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.ifcapi_setMappedInstancePlan(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * Install the pre-computed [`ifc_lite_geometry::MaterialLayerIndex`] (#563)
     * from its flat SoA encoding, so the worker's first batch skips the
     * per-worker [`Self::get_or_build_material_layer_index`] full-file decode
     * scan (the dominant first-batch cost on layered architectural models,
     * which run this on the DEFAULT view). The streaming pre-pass built the
     * index once from the `IfcRelAssociatesMaterial` spans it already scanned
     * (`MaterialLayerIndex::from_spans`) and flat-encoded it here; the flat
     * encoding round-trips bit-for-bit (proven in `material_layer_index` tests),
     * so the injected index equals each worker's `from_content` result.
     *
     * Same injection contract as [`Self::set_referenced_repmaps`]: installed
     * after `setEntityIndex`, and a no-op absence leaves the lazy build intact.
     * @param {Uint32Array | number[]} element_ids
     * @param {Uint32Array | number[]} axis
     * @param {Uint32Array | number[]} layer_counts
     * @param {Float64Array | number[]} direction_sense
     * @param {Float64Array | number[]} offset
     * @param {Uint32Array | number[]} layer_material_ids
     * @param {Float64Array | number[]} layer_thicknesses
     */
    setMaterialLayerIndex(element_ids, axis, layer_counts, direction_sense, offset, layer_material_ids, layer_thicknesses) {
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6;
        try {
            ptr0 = passArray32ToWasm0(element_ids, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(axis, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArray32ToWasm0(layer_counts, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArrayF64ToWasm0(direction_sense, wasm.__wbindgen_export);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArrayF64ToWasm0(offset, wasm.__wbindgen_export);
            len4 = WASM_VECTOR_LEN;
            ptr5 = passArray32ToWasm0(layer_material_ids, wasm.__wbindgen_export);
            len5 = WASM_VECTOR_LEN;
            ptr6 = passArrayF64ToWasm0(layer_thicknesses, wasm.__wbindgen_export);
            len6 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr6) { wasm.__wbindgen_export3(ptr6, len6 * 8, 8); }
            if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 4, 4); }
            if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 8, 8); }
            if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 8, 8); }
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.ifcapi_setMaterialLayerIndex(this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6);
    }
    /**
     * Toggle the "render multilayer walls as a single solid" mode (issue #540).
     *
     * When `enabled` is `true`, every subsequent `processGeometryBatch` call
     * will suppress geometry emission for `IfcBuildingElementPart` entities
     * whose `IfcRelAggregates` parent wall is sliceable (has an
     * `IfcMaterialLayerSetUsage`) AND has its own `Representation`. The
     * parent wall keeps its per-layer sub-mesh colouring, so the visual
     * result is the same as the layered render but with one mesh per wall
     * instead of one per layer part — much cheaper for both CPU and GPU.
     *
     * Default is `false`. Pass `true` before calling `processGeometryBatch`.
     * @param {boolean} enabled
     */
    setMergeLayers(enabled) {
        wasm.ifcapi_setMergeLayers(this.__wbg_ptr, enabled);
    }
    /**
     * Sharded pre-pass (#5582): stash the shard-merged geometry finishes —
     * the `geomFinishes` columns `resolveStyledItemsShard` returns, merged
     * first-wins like `geomColors` — for the next `finalizePrepassStyles` /
     * `finalizePrepassStylesFromSource` call on this instance, which consumes
     * them and emits the aligned `styleFinishes`. Without this call that
     * finalize emits NaN finishes, as it always emitted colours only.
     * @param {Uint32Array | number[]} geom_ids
     * @param {Float32Array | number[]} geom_finishes
     */
    setPrepassGeometryFinishes(geom_ids, geom_finishes) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray32ToWasm0(geom_ids, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(geom_finishes, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.ifcapi_setPrepassGeometryFinishes(this.__wbg_ptr, ptr0, len0, ptr1, len1);
    }
    /**
     * Enable or disable the PARAMETRIC rectangular-opening fast path (the
     * placement-frame, ground-truth-exact analytic cut) for `processGeometryBatch`.
     *
     * DEFAULT ON (corpus-validated; native defaults ON too, and wasm has no env to
     * read `IFC_LITE_RECT_PARAM`, so both targets default in LOCKSTEP -- the
     * byte-identical native==wasm contract requires both take the same path). This
     * toggle is the wasm-side escape hatch mirroring `IFC_LITE_RECT_PARAM=0`.
     * The path subtracts rectangular openings as exact parametric boxes in the host's
     * own placement frame (rotated walls included), deferring any non-clean case to
     * the exact kernel. Pass `false` before `processGeometryBatch` to opt out.
     * @param {boolean} enabled
     */
    setRectParamFastPath(enabled) {
        wasm.ifcapi_setRectParamFastPath(this.__wbg_ptr, enabled);
    }
    /**
     * Install the pre-computed set of `IfcRepresentationMap` ids referenced by
     * an `IfcMappedItem` (issue #957), so the worker's first type-product batch
     * skips the full-file walk once [`Self::set_instantiated_type_ids`] is also installed. The streaming pre-pass built
     * the same set once from its `IfcMappedItem` spans and ships the
     * id list here — bit-identical to what each worker would compute, since a
     * set's membership is order-invariant and consumers only call `.contains`.
     *
     * Installed AFTER `setEntityIndex` (which clears this cache on content
     * swap), so the injected value survives. When this setter is never called
     * (native path, non-streaming callers), the lazy build path is unchanged.
     * @param {Uint32Array | number[]} ids
     */
    setReferencedRepmaps(ids) {
        const ptr0 = passArray32ToWasm0(ids, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.ifcapi_setReferencedRepmaps(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * Toggle the tier-independent small-cut skip (#1286). When `true`,
     * `processGeometryBatch` drops `IfcBooleanResult` differences whose cutter is
     * tiny relative to its host (steel copes/notches) while keeping the
     * tessellation tier — so curves stay full-density. The viewer enables this for
     * the on-screen load; exports/drawings leave it off so their geometry keeps
     * every cut. Default off ⇒ byte-identical to before.
     *
     * Set BEFORE processing — meshes already emitted are not regenerated.
     * @param {boolean} on
     */
    setSkipSmallCuts(on) {
        wasm.ifcapi_setSkipSmallCuts(this.__wbg_ptr, on);
    }
    /**
     * Generate gross hosts by skipping IfcRelVoidsElement subtraction only.
     * Defaults to false. Set before processing; existing meshes are unchanged.
     * @param {boolean} on
     */
    setSkipVoids(on) {
        wasm.ifcapi_setSkipVoids(this.__wbg_ptr, on);
    }
    /**
     * Store the whole IFC source file ONCE per load so the `*FromSource` batch
     * variants can read it from the wasm heap instead of re-copying it per call.
     *
     * Mirrors the `setEntityIndex` lifecycle: called once per worker per load,
     * and REPLACES the previous file wholesale (repeated calls swap the bytes),
     * so a parser/geometry worker reusing one `IfcAPI` across loads is safe.
     * The bytes must be the exact source the batch jobs' byte spans index into
     * (the same buffer passed as `data` to the legacy `processGeometryBatch*`),
     * or the decoded entities won't match — the JS worker installs its own
     * session buffer, so this holds by construction.
     *
     * Taking `Vec<u8>` (by value) means wasm-bindgen hands us ownership of the
     * single JS→wasm copy directly; we wrap it in `Arc` with no second copy.
     * @param {Uint8Array | number[]} data
     */
    setSourceBytes(data) {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.ifcapi_setSourceBytes(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * Install the prepass's authored metallic/roughness per style (#5582):
     * `styleFinishes` carries two floats per `styleIds` entry,
     * `[metallic, roughness]`, NaN for an unauthored field — the
     * `styleFinishes` array every prepass result carries beside `styleColors`.
     * Call it with the same `styleIds` later passed to `processGeometryBatch*`;
     * finishes set for a different style wire are ignored. Empty arrays clear
     * them. Malformed lengths never throw: a style without a complete pair
     * simply gets no finish.
     *
     * The batch stamps each returned `MeshDataJs` (`metallic` / `roughness`)
     * from these, taking each mesh's finish from the style its colour came
     * from (#5984). Occurrences that ride the instanced (IFNS) shard carry
     * theirs in the shard's per-instance finish field (v3).
     * @param {Uint32Array | number[]} style_ids
     * @param {Float32Array | number[]} style_finishes
     */
    setStyleFinishes(style_ids, style_finishes) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray32ToWasm0(style_ids, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(style_finishes, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.ifcapi_setStyleFinishes(this.__wbg_ptr, ptr0, len0, ptr1, len1);
    }
    /**
     * Select the tessellation detail level applied by every subsequent
     * `processGeometryBatch` call (issue #976, step 4).
     *
     * `level` is one of `"lowest" | "low" | "medium" | "high" | "highest"`
     * (case-insensitive). `"medium"` is the default and reproduces the
     * engine's historical hardcoded densities byte-for-byte; lower levels
     * trade curved-surface smoothness for throughput, higher levels reduce
     * faceting on pipes / cylinders / NURBS at a triangle-count cost.
     * Pass `null`/`undefined` to reset to the default.
     *
     * Set BEFORE processing — meshes already emitted are not regenerated.
     * Throws on an unrecognized level so typos fail loudly instead of
     * silently rendering at the wrong density.
     * @param {string | null} [level]
     */
    setTessellationQuality(level) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            var ptr0 = isLikeNone(level) ? 0 : passStringToWasm0(level, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            var len0 = WASM_VECTOR_LEN;
            wasm.ifcapi_setTessellationQuality(retptr, this.__wbg_ptr, ptr0, len0);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeFromExternrefTable0(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Start an out-of-core session from the pre-pass preamble. Replaces any
     * previous content, like `setEntityIndex`. `reserve_bytes` sizes the
     * arena once (the host's budget plus headroom), so it never reallocates
     * below that; 0 lets it grow on demand.
     * @param {Uint8Array | number[]} preamble
     * @param {number} reserve_bytes
     */
    sparseBegin(preamble, reserve_bytes) {
        const val2 = +reserve_bytes;
        const ptr0 = passArray8ToWasm0(preamble, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.ifcapi_sparseBegin(this.__wbg_ptr, ptr0, len0, val2);
    }
    /**
     * Complete per-tile cleanup for unbounded tile meshers: drops ALL derived
     * content slots and diagnostics while keeping only the sparse arena preamble.
     */
    sparseEndTile() {
        wasm.ifcapi_sparseEndTile(this.__wbg_ptr);
    }
    /**
     * End the session and free the arena.
     */
    sparseEnd() {
        wasm.ifcapi_sparseEnd(this.__wbg_ptr);
    }
    /**
     * Ids reachable from `ids` within `max_depth` hops (`0xFFFFFFFF` for the
     * full closure) that are not installed yet, ascending.
     * @param {Uint32Array | number[]} ids
     * @param {number} max_depth
     * @returns {Uint32Array}
     */
    sparseExpand(ids, max_depth) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val2 = +max_depth;
            const ptr0 = passArray32ToWasm0(ids, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.ifcapi_sparseExpand(retptr, this.__wbg_ptr, ptr0, len0, val2);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v3 = getArrayU32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v3;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Install matching records from a complete STEP slice (at most 4 MiB).
     * Pass the absolute byte offset of chunk[0] as low and high u32 words.
     * Both ends must be record boundaries. A cut or oversized slice throws
     * before installation. Returns the number of new records, excluding duplicates.
     * @param {Uint8Array | number[]} chunk
     * @param {Uint32Array | number[]} wanted_ids
     * @param {number} offset_lo
     * @param {number} offset_hi
     * @returns {number}
     */
    sparseInstallFiltered(chunk, wanted_ids, offset_lo, offset_hi) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val3 = +offset_lo;
            const val4 = +offset_hi;
            let ptr0, len0, ptr1, len1;
            try {
                ptr0 = passArray8ToWasm0(chunk, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArray32ToWasm0(wanted_ids, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 1, 1); }
                throw e;
            }
            wasm.ifcapi_sparseInstallFiltered(retptr, this.__wbg_ptr, ptr0, len0, ptr1, len1, val3, val4);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return r0 >>> 0;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Install records from one contiguous read. `spans` is flat
     * `[id, offset, length]` triples into `chunk`.
     * @param {Uint32Array | number[]} spans
     * @param {Uint8Array | number[]} chunk
     */
    sparseInstall(spans, chunk) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray32ToWasm0(spans, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray8ToWasm0(chunk, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.ifcapi_sparseInstall(this.__wbg_ptr, ptr0, len0, ptr1, len1);
    }
    /**
     * Forget results derived while a dependency was missing, before the batch
     * that reported the miss runs again.
     */
    sparseInvalidateDerived() {
        wasm.ifcapi_sparseInvalidateDerived(this.__wbg_ptr);
    }
    /**
     * Ids the file does not hold, so the walk stops asking for them.
     * @param {Uint32Array | number[]} ids
     */
    sparseMarkAbsent(ids) {
        const ptr0 = passArray32ToWasm0(ids, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.ifcapi_sparseMarkAbsent(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * Unified sparse-arena pre-pass dispatcher (packed length-prefixed `u32`
     * slices + `f64` scalars) to keep JS/WASM FFI glue minimal:
     * - `stage = 0`: expand STEP attribute refs (`[ids, attrIndices]`) -> `Uint32Array`
     * - `stage = 1`: meta & sparse facts (`[header(7), rtcCandidates, closureRoots, recordRoots, colourMaps, textureMaps]`)
     * - `stage = 2`: styles & columns (`[flags(1), styled, colourMaps, matDefs, relMats, voids, fills, aggs, defByType, mappedItems]`, `[planeAngle]`)
     * - `stage = 3`: orphan type jobs (`[typeCandidates, refRepmaps, instantiatedTypes]`, `[unitScale, planeAngle]`)
     * @param {number} stage
     * @param {Uint32Array | number[]} packed_u32
     * @param {Float64Array | number[]} scalars_f64
     * @returns {any}
     */
    sparsePrepass(stage, packed_u32, scalars_f64) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val3 = +stage;
            let ptr0, len0, ptr1, len1;
            try {
                ptr0 = passArray32ToWasm0(packed_u32, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArrayF64ToWasm0(scalars_f64, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 8, 8); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
                throw e;
            }
            wasm.ifcapi_sparsePrepass(retptr, this.__wbg_ptr, val3, ptr0, len0, ptr1, len1);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return takeFromExternrefTable0(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Drop every installed record but the preamble (the host's byte budget).
     * Mesh caches survive: they are keyed by entity id, not by arena offset.
     */
    sparseReset() {
        wasm.ifcapi_sparseReset(this.__wbg_ptr);
    }
    /**
     * Declare records that reference a target and must travel with it
     * (indexed colour and texture maps): `referrers[i]` references `targets[i]`.
     * @param {Uint32Array | number[]} targets
     * @param {Uint32Array | number[]} referrers
     */
    sparseSetInverseEdges(targets, referrers) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray32ToWasm0(targets, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(referrers, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.ifcapi_sparseSetInverseEdges(this.__wbg_ptr, ptr0, len0, ptr1, len1);
    }
    /**
     * `[arenaBytes, baseBytes, records, installedBytesTotal,
     * installedRecordsTotal, resets]`.
     * @returns {Float64Array}
     */
    sparseStats() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.ifcapi_sparseStats(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Ids a batch looked up and did not find since the last call.
     * @returns {Uint32Array}
     */
    sparseTakeMisses() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.ifcapi_sparseTakeMisses(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayU32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Get version string
     * @returns {string}
     */
    get version() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.ifcapi_version(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
}
if (Symbol.dispose) IfcAPI.prototype[Symbol.dispose] = IfcAPI.prototype.free;

/**
 * Collection of mesh data for returning multiple meshes
 */
export class MeshCollection {
    static __wrap(ptr) {
        const obj = Object.create(MeshCollection.prototype);
        obj.__wbg_ptr = ptr;
        MeshCollectionFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        MeshCollectionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_meshcollection_free(ptr, 0);
    }
    /**
     * Get building rotation angle in radians (from IfcSite placement)
     * Returns None if no rotation was detected
     * @returns {number | undefined}
     */
    get buildingRotation() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.meshcollection_buildingRotation(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r2 = getDataViewMemory0().getFloat64(retptr + 8 * 1, true);
            return r0 === 0 ? undefined : r2;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The batch's typed CSG / opening diagnostics as a JS object (the
     * `GeometryDiagnostics` contract), or `undefined` if none were recorded. The
     * worker merges these across batches. One serialized value keeps the rich
     * nested shape as a single FFI crossing instead of dozens of getters.
     * @returns {any}
     */
    get diagnostics() {
        const ret = wasm.meshcollection_diagnostics(this.__wbg_ptr);
        return ret;
    }
    /**
     * Encode every eligible mesh into compact GPU records (see the module
     * docs) and empty its vertex arrays. `cell_size` is the spatial cell size
     * in metres at the base level (step 2^-10 m), snapped to that lattice;
     * it must lie in [2^-9, 32] m so a window (65,535 steps) holds any mesh
     * that starts in its cell and is narrower than the cell. Outside that
     * range, or for a `format` other than [`RECORD_FORMAT`], nothing is encoded
     * and the collection is left as it was.
     * @param {number} cell_size
     * @param {number | null} [format]
     * @returns {CompactBatch}
     */
    encodeCompact(cell_size, format) {
        const ret = wasm.meshcollection_encodeCompact(this.__wbg_ptr, cell_size, isLikeNone(format) ? Number.MAX_SAFE_INTEGER : (format) >>> 0);
        return CompactBatch.__wrap(ret);
    }
    /**
     * Per-entity world-space AABBs as a `Float64Array`, SIX values per entry
     * (`minx, miny, minz, maxx, maxy, maxz`), in the same order as
     * [`Self::geometry_hash_ids`] — entry `i` spans `[6*i, 6*i+6)`. Empty
     * unless geometry hashing was enabled; the same
     * `IfcAPI.setComputeGeometryHashes` switch gates both, so nothing is
     * computed when the diff feature is off.
     *
     * Unquantized world `f64` (the file's RTC folded back in), so two
     * revisions that chose different RTC offsets report the same box. This is
     * what lets a consumer say "MOVED" honestly instead of inferring it from a
     * changed hash, which also fires on reshape and on retriangulation.
     *
     * **Frame: WebGL Y-up**, like every other box, position, origin and
     * placement that crosses this boundary (see `MeshDataJs::local_bounds`).
     * The hasher accumulates in the producer's IFC Z-up frame, so the swap
     * `(x,y,z) -> (x,z,-y)` is applied here, on the way out. Unconverted, the
     * boxes would not enclose the very meshes `processGeometryBatch` returns
     * alongside them. Positions are RTC-relative and this box is absolute, so
     * a consumer comparing the two folds `rtcOffset*` in — itself Y-up-swapped.
     *
     * Present for every hashed entity. Its companion
     * [`Self::geometry_volume_values`] is not — see there.
     * @returns {Float64Array}
     */
    get geometryAabbValues() {
        const ret = wasm.meshcollection_geometryAabbValues(this.__wbg_ptr);
        return ret;
    }
    /**
     * Per-entity topology verdict as a `Uint8Array`, one packed byte per entry
     * in [`Self::geometry_hash_ids`] order:
     *
     * * bit 0 (`1`) — every segment closed (no boundary / non-manifold edge)
     * * bit 1 (`2`) — every segment orientable
     * * bit 2 (`4`) — every segment a single connected component
     * * bit 3 (`8`) — the entity produced exactly one segment
     *
     * `0x0F` is exactly the set that carries a volume in
     * [`Self::geometry_volume_values`]. The individual bits are the diagnosis:
     * a model checker can distinguish "this wall is an open shell" (bit 0
     * clear) from "this door is a multi-item assembly whose parts may overlap"
     * (bit 3 clear), which are different findings with different fixes.
     * @returns {Uint8Array}
     */
    get geometryClosureFlags() {
        const ret = wasm.meshcollection_geometryClosureFlags(this.__wbg_ptr);
        return ret;
    }
    /**
     * Number of per-entity geometry fingerprints recorded.
     * @returns {number}
     */
    get geometryHashCount() {
        const ret = wasm.meshcollection_geometryHashCount(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Express ids for the per-entity geometry fingerprints, parallel to
     * [`Self::geometry_hash_values`]. Empty unless geometry hashing was
     * enabled via `IfcAPI.setComputeGeometryHashes`.
     * @returns {Uint32Array}
     */
    get geometryHashIds() {
        const ret = wasm.meshcollection_geometryHashIds(this.__wbg_ptr);
        return ret;
    }
    /**
     * Per-entity geometry fingerprints as a `BigUint64Array`, parallel to
     * [`Self::geometry_hash_ids`]. `u64` is exposed (not hex strings) so JS
     * can compare with `===` and key maps without allocation. Empty unless
     * geometry hashing was enabled.
     * @returns {BigUint64Array}
     */
    get geometryHashValues() {
        const ret = wasm.meshcollection_geometryHashValues(this.__wbg_ptr);
        return ret;
    }
    /**
     * Per-entity enclosed volume in CUBIC METRES as a `Float64Array`, one
     * value per entry in [`Self::geometry_hash_ids`] order. `NaN` means NO
     * TRUSTWORTHY VOLUME — the same absent convention as
     * [`Self::geometry_aabb_values`] — and it is `NaN` for roughly a third of
     * entities by design, not by failure.
     *
     * A value is emitted only when that entity's produced geometry was
     * PROVABLY a single closed, orientable, single-component solid, as decided
     * by the mesher's own orientation pass. Read
     * `ifc_lite_geometry::GeometryHasher::volume` before treating a `NaN` as a
     * bug: an open `SurfaceModel`, a material-layered wall (whose slices are
     * open bands by construction), and any element assembled from more than one
     * representation item all correctly report nothing rather than a plausible
     * wrong number. [`Self::geometry_closure_flags`] says which.
     *
     * This is NOT a substitute for an IFC `BaseQuantities` `GrossVolume`: it is
     * the volume of the geometry that was actually meshed, after opening cuts,
     * and it says nothing about whether a CSG degradation left the host uncut
     * (see the `diagnostics` getter).
     * @returns {Float64Array}
     */
    get geometryVolumeValues() {
        const ret = wasm.meshcollection_geometryVolumeValues(this.__wbg_ptr);
        return ret;
    }
    /**
     * Get mesh at index (clones — non-destructive). Prefer `takeMesh` on the
     * hot streaming path; this stays for callers that read meshes more than once.
     * @param {number} index
     * @returns {MeshDataJs | undefined}
     */
    get(index) {
        const ret = wasm.meshcollection_get(this.__wbg_ptr, index);
        return ret === 0 ? undefined : MeshDataJs.__wrap(ret);
    }
    /**
     * Check if an RTC offset was applied to these meshes (any non-zero
     * component). It can be inside 10 km: the placement-bounds fallback
     * re-bases on the bbox centre when a corner is past 10 km (#4643).
     * @returns {boolean}
     */
    hasRtcOffset() {
        const ret = wasm.meshcollection_hasRtcOffset(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Get number of meshes
     * @returns {number}
     */
    get length() {
        const ret = wasm.meshcollection_length(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Get RTC offset X (for converting local coords back to world coords)
     * Add this to local X coordinates to get world X coordinates
     * @returns {number}
     */
    get rtcOffsetX() {
        const ret = wasm.meshcollection_rtcOffsetX(this.__wbg_ptr);
        return ret;
    }
    /**
     * Get RTC offset Y
     * @returns {number}
     */
    get rtcOffsetY() {
        const ret = wasm.meshcollection_rtcOffsetY(this.__wbg_ptr);
        return ret;
    }
    /**
     * Get RTC offset Z
     * @returns {number}
     */
    get rtcOffsetZ() {
        const ret = wasm.meshcollection_rtcOffsetZ(this.__wbg_ptr);
        return ret;
    }
    /**
     * Take the batch's compact `IFGP` binary GPU parametric descriptor blob (empty when disabled).
     * @returns {Uint8Array}
     */
    takeGpuParametric() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.meshcollection_takeGpuParametric(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayU8FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 1, 1);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * #1097 perf: MOVE the mesh at `index` out of the collection (the Vec
     * buffers are `std::mem::take`-n, leaving an empty stub). The streaming
     * worker reads each mesh exactly once, so moving avoids the full vertex-
     * data clone `get` pays — one fewer copy of positions/normals/indices/uvs/
     * texture per mesh (the JS getters still do the single Rust→JS copy). Calling
     * it twice for the same index yields the second call a DEFAULT mesh:
     * `expressId` 0 and every buffer empty, rather than the metadata-bearing
     * husk the hand-written copy used to leave. The method is read-once by
     * contract and the wasm-contract test pins this.
     * @param {number} index
     * @returns {MeshDataJs | undefined}
     */
    takeMesh(index) {
        const ret = wasm.meshcollection_takeMesh(this.__wbg_ptr, index);
        return ret === 0 ? undefined : MeshDataJs.__wrap(ret);
    }
    /**
     * Get total triangle count across all meshes
     * @returns {number}
     */
    get totalTriangles() {
        const ret = wasm.meshcollection_totalTriangles(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Get total vertex count across all meshes
     * @returns {number}
     */
    get totalVertices() {
        const ret = wasm.meshcollection_totalVertices(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) MeshCollection.prototype[Symbol.dispose] = MeshCollection.prototype.free;

export class MeshDataJs {
    static __wrap(ptr) {
        const obj = Object.create(MeshDataJs.prototype);
        obj.__wbg_ptr = ptr;
        MeshDataJsFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        MeshDataJsFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_meshdatajs_free(ptr, 0);
    }
    /**
     * Model-local representation item that supplied the winning style.
     * @returns {number | undefined}
     */
    get appearanceStyleId() {
        const ret = wasm.meshdatajs_appearanceStyleId(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
    /**
     * Get color as [r, g, b, a] array
     * @returns {Float32Array}
     */
    get color() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.meshdatajs_color(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Get express ID
     * @returns {number}
     */
    get expressId() {
        const ret = wasm.meshdatajs_expressId(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Geometry provenance for the viewer's Model/Types switch (#957 follow-up):
     * 0 = occurrence, 1 = orphan type geometry (no occurrence), 2 = instanced
     * type geometry (hidden in Model mode, shown in Types mode).
     * @returns {number}
     */
    get geometryClass() {
        const ret = wasm.meshdatajs_geometryClass(this.__wbg_ptr);
        return ret;
    }
    /**
     * Source `IfcRepresentationItem`, or `undefined` where identity is merged
     * away. Never set alongside `materialId` (#3199).
     * @returns {number | undefined}
     */
    get geometryItemId() {
        const ret = wasm.meshdatajs_geometryItemId(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
    /**
     * True when this mesh carries a surface texture (#961).
     * @returns {boolean}
     */
    get hasTexture() {
        const ret = wasm.meshdatajs_hasTexture(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Get IFC type name (e.g., "IfcWall", "IfcSpace")
     * @returns {string}
     */
    get ifcType() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.meshdatajs_ifcType(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Get indices as Uint32Array (copy to JS)
     * @returns {Uint32Array}
     */
    get indices() {
        const ret = wasm.meshdatajs_indices(this.__wbg_ptr);
        return ret;
    }
    /**
     * Local (pre-placement, object-space) AABB (issue #1474), WebGL Y-up,
     * `[minX,minY,minZ,maxX,maxY,maxZ]`. `undefined` when not captured
     * (wasm-bindgen maps `Option::None` to `undefined`, not `null`).
     * @returns {Float32Array | undefined}
     */
    get localBounds() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.meshdatajs_localBounds(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            let v1;
            if (r0 !== 0) {
                v1 = getArrayF32FromWasm0(r0, r1).slice();
                wasm.__wbindgen_export3(r0, r1 * 4, 4);
            }
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The resolved `IfcLocalPlacement` chain for this mesh (issue #1474),
     * row-major 4×4, WebGL Y-up. `undefined` when not captured (see
     * `local_bounds` above).
     * @returns {Float64Array | undefined}
     */
    get localToWorld() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.meshdatajs_localToWorld(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            let v1;
            if (r0 !== 0) {
                v1 = getArrayF64FromWasm0(r0, r1).slice();
                wasm.__wbindgen_export3(r0, r1 * 8, 8);
            }
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * `IfcMaterial` layer sliced, or `undefined` (#3199).
     * @returns {number | undefined}
     */
    get materialId() {
        const ret = wasm.meshdatajs_materialId(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
    /**
     * IFC-authored metallic/roughness (#5582). `undefined` when unauthored.
     * @returns {number | undefined}
     */
    get metallic() {
        const ret = wasm.meshdatajs_metallic(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
    /**
     * Get normals as Float32Array (copy to JS)
     * @returns {Float32Array}
     */
    get normals() {
        const ret = wasm.meshdatajs_normals(this.__wbg_ptr);
        return ret;
    }
    /**
     * Per-element local-frame origin (Float64Array[3], WebGL Y-up, metres):
     * world position of vertex i = `origin + positions[3i..3i+3]`. Returns
     * [0,0,0] when positions are absolute (legacy / local frame off).
     * @returns {Float64Array}
     */
    get origin() {
        const ret = wasm.meshdatajs_origin(this.__wbg_ptr);
        return ret;
    }
    /**
     * Get positions as Float32Array (copy to JS)
     * @returns {Float32Array}
     */
    get positions() {
        const ret = wasm.meshdatajs_positions(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number | undefined}
     */
    get roughness() {
        const ret = wasm.meshdatajs_roughness(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
    /**
     * Optional SurfaceColour for the "Shading" GLB-export choice — only
     * present when the file authored a distinct DiffuseColour. JS sees
     * `undefined` when absent (most files).
     * @returns {Float32Array | undefined}
     */
    get shadingColor() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.meshdatajs_shadingColor(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            let v1;
            if (r0 !== 0) {
                v1 = getArrayF32FromWasm0(r0, r1).slice();
                wasm.__wbindgen_export3(r0, r1 * 4, 4);
            }
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {number}
     */
    get textureHeight() {
        const ret = wasm.meshdatajs_textureHeight(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Stable texture dedup key (`IfcSurfaceTexture` express id, #1781).
     * 0 when the mesh is untextured.
     * @returns {number}
     */
    get textureId() {
        const ret = wasm.meshdatajs_textureId(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Sampler wrap for the S axis (`IfcSurfaceTexture.RepeatS`): true = repeat.
     * @returns {boolean}
     */
    get textureRepeatS() {
        const ret = wasm.meshdatajs_textureRepeatS(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Sampler wrap for the T axis (`IfcSurfaceTexture.RepeatT`): true = repeat.
     * @returns {boolean}
     */
    get textureRepeatT() {
        const ret = wasm.meshdatajs_textureRepeatT(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Decoded RGBA8 texture bytes (`width*height*4`). Empty when untextured.
     * @returns {Uint8Array}
     */
    get textureRgba() {
        const ret = wasm.meshdatajs_textureRgba(this.__wbg_ptr);
        return ret;
    }
    /**
     * External image reference (`IfcImageTexture.URLReference`, #1781) for the
     * host to resolve — e.g. a sibling image inside the `.ifcZIP`. `undefined`
     * for untextured meshes and Rust-decoded blob/pixel textures.
     * @returns {string | undefined}
     */
    get textureUrl() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.meshdatajs_textureUrl(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            let v1;
            if (r0 !== 0) {
                v1 = getStringFromWasm0(r0, r1);
                wasm.__wbindgen_export3(r0, r1 * 1, 1);
            }
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {number}
     */
    get textureWidth() {
        const ret = wasm.meshdatajs_textureWidth(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Get triangle count
     * @returns {number}
     */
    get triangleCount() {
        const ret = wasm.meshdatajs_triangleCount(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Per-vertex texture coordinates as Float32Array (u, v pairs). Empty when
     * the mesh is untextured.
     * @returns {Float32Array}
     */
    get uvs() {
        const ret = wasm.meshdatajs_uvs(this.__wbg_ptr);
        return ret;
    }
    /**
     * Get vertex count
     * @returns {number}
     */
    get vertexCount() {
        const ret = wasm.meshdatajs_vertexCount(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) MeshDataJs.prototype[Symbol.dispose] = MeshDataJs.prototype.free;

/**
 * Result of [`IfcAPI::process_geometry_batch_partitioned`]: the flat
 * MeshCollection (transparent + type geometry) and the instanced IFNS shard
 * (opaque ordinary occurrences) from ONE produce_batch. Take-once accessors so
 * the JS side moves each out without a clone.
 */
export class PartitionedBatch {
    static __wrap(ptr) {
        const obj = Object.create(PartitionedBatch.prototype);
        obj.__wbg_ptr = ptr;
        PartitionedBatchFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PartitionedBatchFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_partitionedbatch_free(ptr, 0);
    }
    /**
     * Number of occurrences routed into the instanced shard this batch. The viewer
     * folds this into its total mesh count so the count reflects ALL rendered
     * geometry (flat + instanced), not just the flat MeshCollection.
     * @returns {number}
     */
    get instancedOccurrences() {
        const ret = wasm.partitionedbatch_instancedOccurrences(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Compact `IFGP` binary GPU parametric descriptors emitted this batch. Moves out.
     * @returns {Uint8Array}
     */
    takeGpuParametric() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.partitionedbatch_takeGpuParametric(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayU8FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 1, 1);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The flat MeshCollection (transparent glass + type-product geometry).
     * Moves out — call once.
     * @returns {MeshCollection | undefined}
     */
    takeMeshes() {
        const ret = wasm.partitionedbatch_takeMeshes(this.__wbg_ptr);
        return ret === 0 ? undefined : MeshCollection.__wrap(ret);
    }
    /**
     * The instanced IFNS shard bytes (opaque ordinary occurrences). Moves out.
     * @returns {Uint8Array}
     */
    takeShard() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.partitionedbatch_takeShard(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayU8FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 1, 1);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
}
if (Symbol.dispose) PartitionedBatch.prototype[Symbol.dispose] = PartitionedBatch.prototype.free;

/**
 * A collection of extracted profiles.
 */
export class ProfileCollection {
    static __wrap(ptr) {
        const obj = Object.create(ProfileCollection.prototype);
        obj.__wbg_ptr = ptr;
        ProfileCollectionFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ProfileCollectionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_profilecollection_free(ptr, 0);
    }
    /**
     * Get profile at `index`.  Returns `undefined` for out-of-bounds index.
     * @param {number} index
     * @returns {ProfileEntryJs | undefined}
     */
    get(index) {
        const ret = wasm.profilecollection_get(this.__wbg_ptr, index);
        return ret === 0 ? undefined : ProfileEntryJs.__wrap(ret);
    }
    /**
     * Number of profiles.
     * @returns {number}
     */
    get length() {
        const ret = wasm.profilecollection_length(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Express IDs of elements that had an `IfcExtrudedAreaSolid` (direct or
     * mapped) but whose profile could not be extracted, so they are MISSING
     * from this collection. Empty on a clean model.
     * @returns {Uint32Array}
     */
    get skippedExpressIds() {
        const ret = wasm.profilecollection_skippedExpressIds(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) ProfileCollection.prototype[Symbol.dispose] = ProfileCollection.prototype.free;

/**
 * A single profile entry – raw 2D polygon + world transform.
 *
 * Profile points are in **local 2D profile space** (metres).
 * Apply `transform` to `[x, y, 0, 1]` to get WebGL Y-up world coordinates.
 */
export class ProfileEntryJs {
    static __wrap(ptr) {
        const obj = Object.create(ProfileEntryJs.prototype);
        obj.__wbg_ptr = ptr;
        ProfileEntryJsFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ProfileEntryJsFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_profileentryjs_free(ptr, 0);
    }
    /**
     * Express ID of the building element.
     * @returns {number}
     */
    get expressId() {
        const ret = wasm.profileentryjs_expressId(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Extrusion depth (metres).
     * @returns {number}
     */
    get extrusionDepth() {
        const ret = wasm.profileentryjs_extrusionDepth(this.__wbg_ptr);
        return ret;
    }
    /**
     * Extrusion direction `[dx, dy, dz]` in WebGL Y-up world space (unit vector).
     * @returns {Float32Array}
     */
    get extrusionDir() {
        const ret = wasm.profileentryjs_extrusionDir(this.__wbg_ptr);
        return ret;
    }
    /**
     * Number of points per hole.
     * @returns {Uint32Array}
     */
    get holeCounts() {
        const ret = wasm.profileentryjs_holeCounts(this.__wbg_ptr);
        return ret;
    }
    /**
     * All hole points concatenated: `[x0, y0, x1, y1, …]` (metres).
     * @returns {Float32Array}
     */
    get holePoints() {
        const ret = wasm.profileentryjs_holePoints(this.__wbg_ptr);
        return ret;
    }
    /**
     * IFC type name (e.g., `"IfcWall"`).
     * @returns {string}
     */
    get ifcType() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.profileentryjs_ifcType(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Model index for multi-model federation.
     * @returns {number}
     */
    get modelIndex() {
        const ret = wasm.profileentryjs_modelIndex(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Outer boundary: flat `[x0, y0, x1, y1, …]` in local profile space (metres).
     * @returns {Float32Array}
     */
    get outerPoints() {
        const ret = wasm.profileentryjs_outerPoints(this.__wbg_ptr);
        return ret;
    }
    /**
     * 4 × 4 column-major transform in WebGL Y-up world space.
     * `M * [x, y, 0, 1]ᵀ` gives the world position.
     * @returns {Float32Array}
     */
    get transform() {
        const ret = wasm.profileentryjs_transform(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) ProfileEntryJs.prototype[Symbol.dispose] = ProfileEntryJs.prototype.free;

/**
 * A 2D circle/arc for symbolic representations
 */
export class SymbolicCircle {
    static __wrap(ptr) {
        const obj = Object.create(SymbolicCircle.prototype);
        obj.__wbg_ptr = ptr;
        SymbolicCircleFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SymbolicCircleFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_symboliccircle_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    get centerX() {
        const ret = wasm.symboliccircle_centerX(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get centerY() {
        const ret = wasm.symboliccircle_centerY(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get endAngle() {
        const ret = wasm.symboliccircle_endAngle(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get expressId() {
        const ret = wasm.symboliccircle_expressId(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {string}
     */
    get ifcType() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.symboliccircle_ifcType(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Check if this is a full circle
     * @returns {boolean}
     */
    get isFullCircle() {
        const ret = wasm.symboliccircle_isFullCircle(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {number}
     */
    get radius() {
        const ret = wasm.symboliccircle_radius(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {string}
     */
    get repIdentifier() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.symboliccircle_repIdentifier(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {number}
     */
    get startAngle() {
        const ret = wasm.symboliccircle_startAngle(this.__wbg_ptr);
        return ret;
    }
    /**
     * World-Y elevation captured from the placement chain.
     * @returns {number}
     */
    get worldY() {
        const ret = wasm.symboliccircle_worldY(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) SymbolicCircle.prototype[Symbol.dispose] = SymbolicCircle.prototype.free;

/**
 * A 2D filled region (IfcAnnotationFillArea / IfcAnnotationFillAreaOccurrence).
 *
 * Stores one outer ring of 2D points plus an offset table indexing inner
 * rings (holes). Both rings are stored flat in `points` so the JS side can
 * view the buffer as one Float32Array. The optional `hatch_*` fields encode
 * IfcFillAreaStyleHatching (line spacing, primary/secondary angles, line
 * width) when the IfcStyledItem chain resolves to a hatching style.
 * `has_solid` marks an authored flat colour; a fill with neither flag has no
 * style (outline only for a drawing; the overlay paints the default colour).
 *
 * `holes_offsets` is an inclusive-prefix array describing where each hole
 * begins. The outer ring is implicitly at `points[0..holes_offsets[0]]`
 * (or all points if `holes_offsets` is empty). Each `holes_offsets[i]` is a
 * vertex index, not a byte offset.
 */
export class SymbolicFillArea {
    static __wrap(ptr) {
        const obj = Object.create(SymbolicFillArea.prototype);
        obj.__wbg_ptr = ptr;
        SymbolicFillAreaFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SymbolicFillAreaFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_symbolicfillarea_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    get backgroundA() {
        const ret = wasm.symbolicfillarea_backgroundA(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get backgroundB() {
        const ret = wasm.symbolicfillarea_backgroundB(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get backgroundG() {
        const ret = wasm.symbolicfillarea_backgroundG(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get backgroundR() {
        const ret = wasm.symbolicfillarea_backgroundR(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get expressId() {
        const ret = wasm.symbolicfillarea_expressId(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get fillA() {
        const ret = wasm.symbolicfillarea_fillA(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get fillB() {
        const ret = wasm.symbolicfillarea_fillB(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get fillG() {
        const ret = wasm.symbolicfillarea_fillG(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get fillR() {
        const ret = wasm.symbolicfillarea_fillR(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number | undefined}
     */
    get geometryItemId() {
        const ret = wasm.symbolicfillarea_geometryItemId(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
    /**
     * True when a hatched fill also carries a background colour, painted
     * under the lines (`backgroundR..backgroundA`).
     * @returns {boolean}
     */
    get hasBackground() {
        const ret = wasm.symbolicfillarea_hasBackground(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {boolean}
     */
    get hasHatching() {
        const ret = wasm.symbolicfillarea_hasHatching(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * True when `fillR..fillA` is an authored solid colour; false for a
     * hatched fill (the colour is then the line colour) and for an unstyled
     * one (the colour is only a default).
     * @returns {boolean}
     */
    get hasSolid() {
        const ret = wasm.symbolicfillarea_hasSolid(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {number}
     */
    get hatchAngleSecondary() {
        const ret = wasm.symbolicfillarea_hatchAngleSecondary(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get hatchAngle() {
        const ret = wasm.symbolicfillarea_hatchAngle(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get hatchLineWidth() {
        const ret = wasm.symbolicfillarea_hatchLineWidth(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get hatchSpacing() {
        const ret = wasm.symbolicfillarea_hatchSpacing(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get holeCount() {
        const ret = wasm.symbolicfillarea_holeCount(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Vertex indices marking the start of each hole. Empty = no holes.
     * @returns {Uint32Array}
     */
    get holesOffsets() {
        const ret = wasm.symbolicfillarea_holesOffsets(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {string}
     */
    get ifcType() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.symbolicfillarea_ifcType(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {number}
     */
    get pointCount() {
        const ret = wasm.symbolicfillarea_pointCount(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Flattened ring vertices.
     * @returns {Float32Array}
     */
    get points() {
        const ret = wasm.symbolicfillarea_points(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {string}
     */
    get repIdentifier() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.symbolicfillarea_repIdentifier(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {number}
     */
    get worldY() {
        const ret = wasm.symbolicfillarea_worldY(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) SymbolicFillArea.prototype[Symbol.dispose] = SymbolicFillArea.prototype.free;

/**
 * A single 2D polyline for symbolic representations (Plan, Annotation, FootPrint)
 * Points are stored as [x1, y1, x2, y2, ...] in 2D coordinates
 */
export class SymbolicPolyline {
    static __wrap(ptr) {
        const obj = Object.create(SymbolicPolyline.prototype);
        obj.__wbg_ptr = ptr;
        SymbolicPolylineFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SymbolicPolylineFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_symbolicpolyline_free(ptr, 0);
    }
    /**
     * Get express ID of the parent element
     * @returns {number}
     */
    get expressId() {
        const ret = wasm.symbolicpolyline_expressId(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Get IFC type name (e.g., "IfcDoor", "IfcWindow")
     * @returns {string}
     */
    get ifcType() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.symbolicpolyline_ifcType(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Check if this is a closed loop
     * @returns {boolean}
     */
    get isClosed() {
        const ret = wasm.symbolicpolyline_isClosed(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Get number of points
     * @returns {number}
     */
    get pointCount() {
        const ret = wasm.symbolicpolyline_pointCount(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Get 2D points as Float32Array [x1, y1, x2, y2, ...]
     * @returns {Float32Array}
     */
    get points() {
        const ret = wasm.symbolicpolyline_points(this.__wbg_ptr);
        return ret;
    }
    /**
     * Get representation identifier ("Plan", "Annotation", "FootPrint", "Axis", or e.g. "Body" for a Plan-context symbol)
     * @returns {string}
     */
    get repIdentifier() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.symbolicpolyline_repIdentifier(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * World-Y elevation captured from the placement chain (or first 3D
     * point's Z component). JS uses this as the canonical bucket key.
     * @returns {number}
     */
    get worldY() {
        const ret = wasm.symbolicpolyline_worldY(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) SymbolicPolyline.prototype[Symbol.dispose] = SymbolicPolyline.prototype.free;

/**
 * Collection of symbolic representations for an IFC model
 */
export class SymbolicRepresentationCollection {
    static __wrap(ptr) {
        const obj = Object.create(SymbolicRepresentationCollection.prototype);
        obj.__wbg_ptr = ptr;
        SymbolicRepresentationCollectionFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SymbolicRepresentationCollectionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_symbolicrepresentationcollection_free(ptr, 0);
    }
    /**
     * Get number of circles/arcs
     * @returns {number}
     */
    get circleCount() {
        const ret = wasm.symbolicrepresentationcollection_circleCount(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Get number of fill areas
     * @returns {number}
     */
    get fillCount() {
        const ret = wasm.symbolicrepresentationcollection_fillCount(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Get circle at index
     * @param {number} index
     * @returns {SymbolicCircle | undefined}
     */
    getCircle(index) {
        const ret = wasm.symbolicrepresentationcollection_getCircle(this.__wbg_ptr, index);
        return ret === 0 ? undefined : SymbolicCircle.__wrap(ret);
    }
    /**
     * Get all express IDs that have symbolic representations
     * @returns {Uint32Array}
     */
    getExpressIds() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.symbolicrepresentationcollection_getExpressIds(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayU32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Get fill area at index.
     * @param {number} index
     * @returns {SymbolicFillArea | undefined}
     */
    getFill(index) {
        const ret = wasm.symbolicrepresentationcollection_getFill(this.__wbg_ptr, index);
        return ret === 0 ? undefined : SymbolicFillArea.__wrap(ret);
    }
    /**
     * Get polyline at index
     * @param {number} index
     * @returns {SymbolicPolyline | undefined}
     */
    getPolyline(index) {
        const ret = wasm.symbolicrepresentationcollection_getPolyline(this.__wbg_ptr, index);
        return ret === 0 ? undefined : SymbolicPolyline.__wrap(ret);
    }
    /**
     * Get text annotation at index.
     * @param {number} index
     * @returns {SymbolicText | undefined}
     */
    getText(index) {
        const ret = wasm.symbolicrepresentationcollection_getText(this.__wbg_ptr, index);
        return ret === 0 ? undefined : SymbolicText.__wrap(ret);
    }
    /**
     * Check if collection is empty. A TRUNCATED result never is, even with no
     * primitives; the reasoning and the parity test are in `symbolic_truncation.rs`.
     * @returns {boolean}
     */
    get isEmpty() {
        const ret = wasm.symbolicrepresentationcollection_isEmpty(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Get number of polylines
     * @returns {number}
     */
    get polylineCount() {
        const ret = wasm.symbolicrepresentationcollection_polylineCount(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Get number of text annotations
     * @returns {number}
     */
    get textCount() {
        const ret = wasm.symbolicrepresentationcollection_textCount(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Get total count of all symbolic items
     * @returns {number}
     */
    get totalCount() {
        const ret = wasm.symbolicrepresentationcollection_totalCount(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Primitive count at which extraction stopped, else `undefined`.
     * @returns {number | undefined}
     */
    get truncatedAt() {
        const ret = wasm.symbolicrepresentationcollection_truncatedAt(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
    /**
     * The bound's numeric value, when the reason has one, else `undefined`.
     * Absent for the per-item reasons, whose bound is per item and not
     * comparable with `truncatedAt`.
     * @returns {number | undefined}
     */
    get truncatedLimit() {
        const ret = wasm.symbolicrepresentationcollection_truncatedLimit(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
    /**
     * Which bound stopped extraction, else `undefined`. One of
     * `element-count`, `output-bytes`, `item-depth`, `item-revisits`,
     * `item-cycle` — the same kebab-case strings the JSON path emits, so a
     * consumer reading either surface reads one vocabulary.
     * @returns {string | undefined}
     */
    get truncatedReason() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.symbolicrepresentationcollection_truncatedReason(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            let v1;
            if (r0 !== 0) {
                v1 = getStringFromWasm0(r0, r1);
                wasm.__wbindgen_export3(r0, r1 * 1, 1);
            }
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
}
if (Symbol.dispose) SymbolicRepresentationCollection.prototype[Symbol.dispose] = SymbolicRepresentationCollection.prototype.free;

/**
 * A 2D text annotation (IfcTextLiteral / IfcTextLiteralWithExtent).
 *
 * Position is in the same 2D coordinate space as `SymbolicPolyline` (i.e. the
 * floor-plan / annotation overlay's local frame after applying placement +
 * RTC). The text-orientation pair `(cos, sin)` rotates the baseline from the
 * `+x` axis. Height is the IFC font height in model units, scaled by the
 * project's length-unit factor so the renderer can convert directly to world
 * units. Alignment is the IFC `BoxAlignment` string verbatim
 * (`top-left`, `center`, `bottom-right`, …) — the renderer can interpret it.
 */
export class SymbolicText {
    static __wrap(ptr) {
        const obj = Object.create(SymbolicText.prototype);
        obj.__wbg_ptr = ptr;
        SymbolicTextFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SymbolicTextFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_symbolictext_free(ptr, 0);
    }
    /**
     * @returns {string}
     */
    get alignment() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.symbolictext_alignment(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {number}
     */
    get colorA() {
        const ret = wasm.symbolictext_colorA(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get colorB() {
        const ret = wasm.symbolictext_colorB(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get colorG() {
        const ret = wasm.symbolictext_colorG(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get colorR() {
        const ret = wasm.symbolictext_colorR(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {string}
     */
    get content() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.symbolictext_content(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {number}
     */
    get dirX() {
        const ret = wasm.symbolictext_dirX(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get dirY() {
        const ret = wasm.symbolictext_dirY(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get expressId() {
        const ret = wasm.symbolictext_expressId(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get height() {
        const ret = wasm.symbolictext_height(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {string}
     */
    get ifcType() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.symbolictext_ifcType(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {string}
     */
    get repIdentifier() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.symbolictext_repIdentifier(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {number}
     */
    get targetPx() {
        const ret = wasm.symbolictext_targetPx(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get worldY() {
        const ret = wasm.symbolictext_worldY(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get x() {
        const ret = wasm.symbolictext_x(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get y() {
        const ret = wasm.symbolictext_y(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) SymbolicText.prototype[Symbol.dispose] = SymbolicText.prototype.free;

/**
 * Stateful streaming STEP lexer & index extractor for unbounded IFC files.
 */
export class UnboundedStreamScanner {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        UnboundedStreamScannerFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_unboundedstreamscanner_free(ptr, 0);
    }
    /**
     * @returns {UnboundedScanChunk}
     */
    finish() {
        const ret = wasm.unboundedstreamscanner_finish(this.__wbg_ptr);
        return ret;
    }
    /**
     * @param {boolean} start_in_data
     */
    constructor(start_in_data) {
        const ret = wasm.unboundedstreamscanner_new(start_in_data);
        this.__wbg_ptr = ret;
        UnboundedStreamScannerFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * @param {Uint8Array | number[]} chunk
     * @param {number} offset_lo
     * @param {number} offset_hi
     * @returns {UnboundedScanChunk}
     */
    pushChunk(chunk, offset_lo, offset_hi) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val2 = +offset_lo;
            const val3 = +offset_hi;
            const ptr0 = passArray8ToWasm0(chunk, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.unboundedstreamscanner_pushChunk(retptr, this.__wbg_ptr, ptr0, len0, val2, val3);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return takeFromExternrefTable0(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A successful seed overrides any previously scanned placement with the
     * same ID until a later STEP definition or successful seed replaces it.
     * @param {Uint32Array | number[]} ids
     * @param {Uint32Array | number[]} parents
     * @param {Float64Array | number[]} mats
     */
    seedSharedPlacements(ids, parents, mats) {
        let ptr0, len0, ptr1, len1, ptr2, len2;
        try {
            ptr0 = passArray32ToWasm0(ids, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(parents, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF64ToWasm0(mats, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 8, 8); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.unboundedstreamscanner_seedSharedPlacements(this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2);
    }
}
if (Symbol.dispose) UnboundedStreamScanner.prototype[Symbol.dispose] = UnboundedStreamScanner.prototype.free;

/**
 * Get WASM memory to allow JavaScript to create TypedArray views
 * @returns {any}
 */
export function get_memory() {
    const ret = wasm.get_memory();
    return ret;
}

/**
 * Initialize the WASM module.
 *
 * This function is called automatically when the WASM module is loaded.
 * It sets up panic hooks for better error messages in the browser console,
 * and points core's scan diagnostics at that console too.
 */
export function init() {
    wasm.init();
}

/**
 * Install (or, with `undefined`, remove) the callback invoked at most once a
 * second while geometry work is in progress inside a WASM call. It runs
 * synchronously inside that call, so it must only do something cheap such as
 * `postMessage`, and must not call back into this module.
 * @param {Function | null} [callback]
 */
export function setGeometryProgressCallback(callback) {
    wasm.setGeometryProgressCallback(isLikeNone(callback) ? 0 : addToExternrefTable0(callback));
}

/**
 * Get the version of IFC-Lite.
 *
 * # Returns
 *
 * Version string (e.g., "0.1.0")
 *
 * # Example
 *
 * ```javascript
 * console.log(`IFC-Lite version: ${version()}`);
 * ```
 * @returns {string}
 */
export function version() {
    let deferred1_0;
    let deferred1_1;
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
        wasm.version(retptr);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        deferred1_0 = r0;
        deferred1_1 = r1;
        return getStringFromWasm0(r0, r1);
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
        wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
    }
}
function __wbg_get_imports() {
    const import0 = {
        __proto__: null,
        __wbg_Error_208446807d0d1e30: function(arg0, arg1) {
            const ret = Error(getStringFromWasm0(arg0, arg1));
            return ret;
        },
        __wbg___wbindgen_boolean_get_4f1baf9a00be3c74: function(arg0) {
            const v = arg0;
            const ret = typeof(v) === 'boolean' ? v : undefined;
            return isLikeNone(ret) ? 0xFFFFFF : ret ? 1 : 0;
        },
        __wbg___wbindgen_is_null_c22311b1cc228e3a: function(arg0) {
            const ret = arg0 === null;
            return ret;
        },
        __wbg___wbindgen_is_object_8b968c3ab8e96595: function(arg0) {
            const val = arg0;
            const ret = typeof(val) === 'object' && val !== null;
            return ret;
        },
        __wbg___wbindgen_is_undefined_be5b34249ff1fc15: function(arg0) {
            const ret = arg0 === undefined;
            return ret;
        },
        __wbg___wbindgen_memory_17a1178bc3328ea3: function() {
            const ret = wasm.memory;
            return ret;
        },
        __wbg___wbindgen_number_get_934b640d0889af78: function(arg0, arg1) {
            const obj = arg1;
            const ret = typeof(obj) === 'number' ? obj : undefined;
            getDataViewMemory0().setFloat64((arg0 >>> 0) + 8 * 1, isLikeNone(ret) ? 0 : ret, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, !isLikeNone(ret), true);
        },
        __wbg___wbindgen_string_get_7ce8eee7fd327545: function(arg0, arg1) {
            const obj = arg1;
            const ret = typeof(obj) === 'string' ? obj : undefined;
            var ptr1 = isLikeNone(ret) ? 0 : passStringToWasm0(ret, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            var len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg___wbindgen_throw_4c88d8bf264fd984: function(arg0, arg1) {
            throw new Error(getStringFromWasm0(arg0, arg1));
        },
        __wbg_error_757e9472f8410341: function(arg0, arg1) {
            let deferred0_0;
            let deferred0_1;
            try {
                deferred0_0 = arg0;
                deferred0_1 = arg1;
                console.error(getStringFromWasm0(arg0, arg1));
            } finally {
                wasm.__wbindgen_export3(deferred0_0, deferred0_1, 1);
            }
        },
        __wbg_hostCall0_b9d51dd698d925bb: function() { return handleError(function (arg0, arg1) {
            hostCall0(arg0, arg1);
        }, arguments); },
        __wbg_hostCall1_5e41710544eabb0b: function() { return handleError(function (arg0, arg1, arg2) {
            hostCall1(arg0, arg1, arg2);
        }, arguments); },
        __wbg_hostReflectGet_9bcb5da3c3fac380: function() { return handleError(function (arg0, arg1) {
            hostReflectGet(arg0, arg1);
        }, arguments); },
        __wbg_info_ef9e889444913d2f: function(arg0) {
            console.info(arg0);
        },
        __wbg_isArray_bcf1376d0d732d08: function(arg0) {
            const ret = Array.isArray(arg0);
            return ret;
        },
        __wbg_length_5a8bb8abe1e54e15: function(arg0) {
            const ret = arg0.length;
            return ret;
        },
        __wbg_new_37eb45aaf5eeb820: function() {
            const ret = new Array();
            return ret;
        },
        __wbg_new_bb74001155cb8ca8: function() {
            const ret = new Error();
            return ret;
        },
        __wbg_new_cd4348290afae586: function() {
            const ret = new Object();
            return ret;
        },
        __wbg_new_from_slice_1ed4a41a79189233: function(arg0, arg1) {
            const ret = new Uint16Array(getArrayU16FromWasm0(arg0, arg1));
            return ret;
        },
        __wbg_new_from_slice_3512352010266e02: function(arg0, arg1) {
            const ret = new Uint32Array(getArrayU32FromWasm0(arg0, arg1));
            return ret;
        },
        __wbg_new_from_slice_355c10c5d8f2addb: function(arg0, arg1) {
            const ret = new Float32Array(getArrayF32FromWasm0(arg0, arg1));
            return ret;
        },
        __wbg_new_from_slice_4ebeaebaf10267f2: function(arg0, arg1) {
            const ret = new BigUint64Array(getArrayU64FromWasm0(arg0, arg1));
            return ret;
        },
        __wbg_new_from_slice_aaf85a9746711968: function(arg0, arg1) {
            const ret = new Float64Array(getArrayF64FromWasm0(arg0, arg1));
            return ret;
        },
        __wbg_new_from_slice_b8daf545a41c6aa0: function(arg0, arg1) {
            const ret = new Uint8Array(getArrayU8FromWasm0(arg0, arg1));
            return ret;
        },
        __wbg_new_from_slice_e0c60a796e12bb7c: function(arg0, arg1) {
            const ret = new Int32Array(getArrayI32FromWasm0(arg0, arg1));
            return ret;
        },
        __wbg_new_with_length_07edd8a7019b8c30: function(arg0) {
            const ret = new Float64Array(arg0 >>> 0);
            return ret;
        },
        __wbg_new_with_length_a3dc62dea6e2e158: function(arg0) {
            const ret = new Array(arg0 >>> 0);
            return ret;
        },
        __wbg_now_463ac581d2fc7ea3: function() {
            const ret = Date.now();
            return ret;
        },
        __wbg_push_c9f4893fc209f768: function(arg0, arg1) {
            const ret = arg0.push(arg1);
            return ret;
        },
        __wbg_set_2793479888329cb6: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = Reflect.set(arg0, arg1, arg2);
            return ret;
        }, arguments); },
        __wbg_set_59dc36dce85e2698: function(arg0, arg1, arg2) {
            arg0.set(getArrayF64FromWasm0(arg1, arg2));
        },
        __wbg_set_d2d33b52458e984a: function(arg0, arg1, arg2) {
            arg0[arg1 >>> 0] = arg2;
        },
        __wbg_stack_575c4e0918581b9c: function(arg0, arg1) {
            const ret = arg1.stack;
            const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            const len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg_static_accessor_GLOBAL_THIS_003ee833af9699fc: function() {
            const ret = typeof globalThis === 'undefined' ? undefined : globalThis;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_static_accessor_GLOBAL_e4293fb22cbe77da: function() {
            const ret = typeof global === 'undefined' ? undefined : global;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_static_accessor_SELF_53bb20457401453d: function() {
            const ret = typeof self === 'undefined' ? undefined : self;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_static_accessor_WINDOW_b5e0810bfecb7feb: function() {
            const ret = typeof window === 'undefined' ? undefined : window;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_warn_228ff2257384d295: function(arg0) {
            console.warn(arg0);
        },
        __wbg_warn_42702744b2284b6f: function(arg0, arg1) {
            console.warn(arg0, arg1);
        },
        __wbindgen_generic_0000000000000001: function(arg0) {
            // Cast intrinsic for `F64 -> Externref`.
            const ret = arg0;
            return ret;
        },
        __wbindgen_generic_0000000000000002: function(arg0, arg1) {
            // Cast intrinsic for `Ref(String) -> Externref`.
            const ret = getStringFromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_generic_0000000000000003: function(arg0) {
            // Cast intrinsic for `U64 -> Externref`.
            const ret = BigInt.asUintN(64, arg0);
            return ret;
        },
        __wbindgen_init_externref_table: function() {
            const table = wasm.__wbindgen_externrefs;
            table.set(0, undefined);
            table.set(1024, undefined);
            table.set(1025, null);
            table.set(1026, true);
            table.set(1027, false);
        },
    };
    return {
        __proto__: null,
        "./ifc-lite_bg.js": import0,
        "./snippets/ifc-lite-wasm-cda0a9d637d1a30b/inline0.js": import1,
    };
}

const AlignmentAxisJsFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_alignmentaxisjs_free(ptr, 1));
const CompactBatchFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_compactbatch_free(ptr, 1));
const GridAxisCollectionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_gridaxiscollection_free(ptr, 1));
const GridAxisJsFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_gridaxisjs_free(ptr, 1));
const IfcAPIFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_ifcapi_free(ptr, 1));
const MeshCollectionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_meshcollection_free(ptr, 1));
const MeshDataJsFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_meshdatajs_free(ptr, 1));
const PartitionedBatchFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_partitionedbatch_free(ptr, 1));
const ProfileCollectionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_profilecollection_free(ptr, 1));
const ProfileEntryJsFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_profileentryjs_free(ptr, 1));
const SymbolicCircleFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_symboliccircle_free(ptr, 1));
const SymbolicFillAreaFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_symbolicfillarea_free(ptr, 1));
const SymbolicPolylineFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_symbolicpolyline_free(ptr, 1));
const SymbolicRepresentationCollectionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_symbolicrepresentationcollection_free(ptr, 1));
const SymbolicTextFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_symbolictext_free(ptr, 1));
const UnboundedStreamScannerFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_unboundedstreamscanner_free(ptr, 1));

function addToExternrefTable0(obj) {
    const idx = wasm.__wbindgen_export5();
    wasm.__wbindgen_externrefs.set(idx, obj);
    return idx;
}

function getArrayF32FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getFloat32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

function getArrayF64FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getFloat64ArrayMemory0().subarray(ptr / 8, ptr / 8 + len);
}

function getArrayI32FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getInt32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

function getArrayU16FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint16ArrayMemory0().subarray(ptr / 2, ptr / 2 + len);
}

function getArrayU32FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

function getArrayU64FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getBigUint64ArrayMemory0().subarray(ptr / 8, ptr / 8 + len);
}

function getArrayU8FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
}

let cachedBigUint64ArrayMemory0 = null;
function getBigUint64ArrayMemory0() {
    if (cachedBigUint64ArrayMemory0 === null || cachedBigUint64ArrayMemory0.byteLength === 0) {
        cachedBigUint64ArrayMemory0 = new BigUint64Array(wasm.memory.buffer);
    }
    return cachedBigUint64ArrayMemory0;
}

let cachedDataViewMemory0 = null;
function getDataViewMemory0() {
    if (cachedDataViewMemory0 === null || cachedDataViewMemory0.buffer.detached === true || (cachedDataViewMemory0.buffer.detached === undefined && cachedDataViewMemory0.buffer !== wasm.memory.buffer)) {
        cachedDataViewMemory0 = new DataView(wasm.memory.buffer);
    }
    return cachedDataViewMemory0;
}

let cachedFloat32ArrayMemory0 = null;
function getFloat32ArrayMemory0() {
    if (cachedFloat32ArrayMemory0 === null || cachedFloat32ArrayMemory0.byteLength === 0) {
        cachedFloat32ArrayMemory0 = new Float32Array(wasm.memory.buffer);
    }
    return cachedFloat32ArrayMemory0;
}

let cachedFloat64ArrayMemory0 = null;
function getFloat64ArrayMemory0() {
    if (cachedFloat64ArrayMemory0 === null || cachedFloat64ArrayMemory0.byteLength === 0) {
        cachedFloat64ArrayMemory0 = new Float64Array(wasm.memory.buffer);
    }
    return cachedFloat64ArrayMemory0;
}

let cachedInt32ArrayMemory0 = null;
function getInt32ArrayMemory0() {
    if (cachedInt32ArrayMemory0 === null || cachedInt32ArrayMemory0.byteLength === 0) {
        cachedInt32ArrayMemory0 = new Int32Array(wasm.memory.buffer);
    }
    return cachedInt32ArrayMemory0;
}

function getStringFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return decodeText(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

let cachedUint16ArrayMemory0 = null;
function getUint16ArrayMemory0() {
    if (cachedUint16ArrayMemory0 === null || cachedUint16ArrayMemory0.byteLength === 0) {
        cachedUint16ArrayMemory0 = new Uint16Array(wasm.memory.buffer);
    }
    return cachedUint16ArrayMemory0;
}

let cachedUint32ArrayMemory0 = null;
function getUint32ArrayMemory0() {
    if (cachedUint32ArrayMemory0 === null || cachedUint32ArrayMemory0.byteLength === 0) {
        cachedUint32ArrayMemory0 = new Uint32Array(wasm.memory.buffer);
    }
    return cachedUint32ArrayMemory0;
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function handleError(f, args) {
    try {
        return f.apply(this, args);
    } catch (e) {
        const idx = addToExternrefTable0(e);
        wasm.__wbindgen_export4(idx);
    }
}

function isLikeNone(x) {
    return x === undefined || x === null;
}

function passArray32ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 4, 4) >>> 0;
    getUint32ArrayMemory0().set(arg, ptr / 4);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArray8ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 1, 1) >>> 0;
    getUint8ArrayMemory0().set(arg, ptr / 1);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArrayF32ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 4, 4) >>> 0;
    getFloat32ArrayMemory0().set(arg, ptr / 4);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArrayF64ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 8, 8) >>> 0;
    getFloat64ArrayMemory0().set(arg, ptr / 8);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArrayJsValueToWasm0(array, malloc) {
    const ptr = malloc(array.length * 4, 4) >>> 0;
    for (let i = 0; i < array.length; i++) {
        const add = addToExternrefTable0(array[i]);
        getDataViewMemory0().setUint32(ptr + 4 * i, add, true);
    }
    WASM_VECTOR_LEN = array.length;
    return ptr;
}

function passStringToWasm0(arg, malloc, realloc) {
    if (realloc === undefined) {
        const buf = cachedTextEncoder.encode(arg);
        const ptr = malloc(buf.length, 1) >>> 0;
        getUint8ArrayMemory0().subarray(ptr, ptr + buf.length).set(buf);
        WASM_VECTOR_LEN = buf.length;
        return ptr;
    }

    let len = arg.length;
    let ptr = malloc(len, 1) >>> 0;

    const mem = getUint8ArrayMemory0();

    let offset = 0;

    for (; offset < len; offset++) {
        const code = arg.charCodeAt(offset);
        if (code > 0x7F) break;
        mem[ptr + offset] = code;
    }
    if (offset !== len) {
        if (offset !== 0) {
            arg = arg.slice(offset);
        }
        ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
        const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
        const ret = cachedTextEncoder.encodeInto(arg, view);

        offset += ret.written;
        ptr = realloc(ptr, len, offset, 1) >>> 0;
    }

    WASM_VECTOR_LEN = offset;
    return ptr;
}

function takeFromExternrefTable0(idx) {
    const value = wasm.__wbindgen_externrefs.get(idx);
    wasm.__wbindgen_export6(idx);
    return value;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
cachedTextDecoder.decode();
const MAX_SAFARI_DECODE_BYTES = 2146435072;
let numBytesDecoded = 0;
function decodeText(bytes) {
    numBytesDecoded += bytes.length;
    if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
        cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
        cachedTextDecoder.decode();
        numBytesDecoded = bytes.length;
    }
    return cachedTextDecoder.decode(bytes);
}

const cachedTextEncoder = new TextEncoder();

if (!('encodeInto' in cachedTextEncoder)) {
    cachedTextEncoder.encodeInto = function (arg, view) {
        const buf = cachedTextEncoder.encode(arg);
        view.set(buf);
        return {
            read: arg.length,
            written: buf.length
        };
    };
}

let WASM_VECTOR_LEN = 0;

let wasmModule, wasmInstance, wasm;
function __wbg_finalize_init(instance, module) {
    wasmInstance = instance;
    wasm = instance.exports;
    wasmModule = module;
    cachedBigUint64ArrayMemory0 = null;
    cachedDataViewMemory0 = null;
    cachedFloat32ArrayMemory0 = null;
    cachedFloat64ArrayMemory0 = null;
    cachedInt32ArrayMemory0 = null;
    cachedUint16ArrayMemory0 = null;
    cachedUint32ArrayMemory0 = null;
    cachedUint8ArrayMemory0 = null;
    wasm.__wbindgen_start();
    return wasm;
}

async function __wbg_load(module, imports) {
    if (typeof Response === 'function' && module instanceof Response) {
        if (!module.ok) {
            throw new Error(`failed to fetch Wasm: ${module.status} ${module.statusText} fetching '${module.url}'`);
        }

        if (typeof WebAssembly.instantiateStreaming === 'function') {
            try {
                return await WebAssembly.instantiateStreaming(module, imports);
            } catch (e) {
                const validResponse = expectedResponseType(module.type);

                if (validResponse && module.headers.get('Content-Type') !== 'application/wasm') {
                    console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);

                } else { throw e; }
            }
        }

        const bytes = await module.arrayBuffer();
        return await WebAssembly.instantiate(bytes, imports);
    } else {
        const instance = await WebAssembly.instantiate(module, imports);

        if (instance instanceof WebAssembly.Instance) {
            return { instance, module };
        } else {
            return instance;
        }
    }

    function expectedResponseType(type) {
        switch (type) {
            case 'basic': case 'cors': case 'default': return true;
        }
        return false;
    }
}

function initSync(module) {
    if (wasm !== undefined) return wasm;


    if (module !== undefined) {
        if (Object.getPrototypeOf(module) === Object.prototype) {
            ({module} = module)
        } else {
            console.warn('using deprecated parameters for `initSync()`; pass a single object instead')
        }
    }

    const imports = __wbg_get_imports();
    if (!(module instanceof WebAssembly.Module)) {
        module = new WebAssembly.Module(module);
    }
    const instance = new WebAssembly.Instance(module, imports);
    return __wbg_finalize_init(instance, module);
}

let __wbg_init_promise;
async function __wbg_init(module_or_path) {
    if (wasm !== undefined) return wasm;
    if (__wbg_init_promise === undefined) {
        __wbg_init_promise = __wbg_init_once(module_or_path);
        __wbg_init_promise.catch(() => { __wbg_init_promise = undefined; });
    }
    return __wbg_init_promise;
}

async function __wbg_init_once(module_or_path) {

    if (module_or_path !== undefined) {
        if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
            ({module_or_path} = module_or_path)
        } else {
            console.warn('using deprecated parameters for the initialization function; pass a single object instead')
        }
    }

    if (module_or_path === undefined) {
        module_or_path = new URL('ifc-lite_bg.wasm', import.meta.url);
    }
    const imports = __wbg_get_imports();

    if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
        module_or_path = fetch(module_or_path);
    }

    const { instance, module } = await __wbg_load(await module_or_path, imports);

    return __wbg_finalize_init(instance, module);
}

export { initSync, __wbg_init as default };

// ifc-lite lazy extras bridge (scripts/lib/stitch-wasm-extras.mjs)
let __extrasMod = null;
let __extrasReady = null;
let __extrasInitKey;
const __FN_PROPS = new Set(['length', 'toString', 'valueOf', 'call', 'apply', 'bind', 'constructor']);
function __unwrapExtrasInput(module_or_path) {
  if (typeof module_or_path === 'object' && module_or_path !== null && 'module_or_path' in module_or_path) {
    return module_or_path.module_or_path;
  }
  return module_or_path;
}
function __resolveNodeExtrasPaths() {
  const proc = globalThis.process;
  if (!proc || typeof proc.getBuiltinModule !== 'function' || !import.meta.url.startsWith('file:')) return null;
  const nodeModule = proc.getBuiltinModule('node:module');
  const nodeFs = proc.getBuiltinModule('node:fs');
  const nodePath = proc.getBuiltinModule('node:path');
  const nodeUrl = proc.getBuiltinModule('node:url');
  if (!nodeModule || !nodeFs || !nodePath || !nodeUrl) return null;
  const baseDir = nodePath.dirname(nodeUrl.fileURLToPath(import.meta.url));
  const extrasJs = nodePath.join(baseDir, '..', 'pkg-extras', 'ifc-lite-extras.js');
  const extrasWasm = extrasJs.replace(/\.js$/, '_bg.wasm');
  return { nodeModule, nodeFs, extrasJs, extrasWasm };
}
async function __readNodeExtrasBytesAsync() {
  const proc = globalThis.process;
  if (!proc || !proc.versions || !proc.versions.node || !import.meta.url.startsWith('file:')) return undefined;
  const fsMod = 'node:fs/promises';
  const pathMod = 'node:path';
  const urlMod = 'node:url';
  const [{ readFile }, { dirname, join }, { fileURLToPath }] = await Promise.all([
    import(/* @vite-ignore */ fsMod),
    import(/* @vite-ignore */ pathMod),
    import(/* @vite-ignore */ urlMod),
  ]);
  return readFile(
    join(dirname(fileURLToPath(import.meta.url)), '..', 'pkg-extras', 'ifc-lite-extras.js').replace(/\.js$/, '_bg.wasm'),
  );
}
function __resolveNodeExtras() {
  const ctx = __resolveNodeExtrasPaths();
  if (!ctx) return null;
  let mod;
  try {
    const req = ctx.nodeModule.createRequire(import.meta.url);
    mod = req(ctx.extrasJs);
  } catch (err) {
    if (err && (err.code === 'ERR_REQUIRE_ESM' || err.code === 'ERR_UNSUPPORTED_ESM_URL_SCHEME')) {
      return null;
    }
    throw err;
  }
  mod.initSync({ module: ctx.nodeFs.readFileSync(ctx.extrasWasm) });
  __extrasMod = mod;
  return mod;
}
export function initExtras(module_or_path) {
  const key = __unwrapExtrasInput(module_or_path);
  // Observe promised inputs synchronously so Node never raises an unhandled rejection before await/dedup.
  if (key && typeof key.then === 'function') key.then(() => {}, () => {});
  if (__extrasMod) return Promise.resolve();
  if (__extrasReady) {
    if (key === undefined || key === __extrasInitKey) return __extrasReady;
    return __extrasReady.then(
      () => undefined,
      () => initExtras(module_or_path),
    );
  }
  __extrasInitKey = key;
  let pending;
  pending = (async () => {
    try {
      const mod = await import('../pkg-extras/ifc-lite-extras.js');
      if (__extrasMod) return;
      let initInput = key;
      if (initInput === undefined) {
        const ctx = __resolveNodeExtrasPaths();
        initInput = ctx ? ctx.nodeFs.readFileSync(ctx.extrasWasm) : await __readNodeExtrasBytesAsync();
      }
      const arg = initInput === undefined ? undefined : { module_or_path: initInput };
      await mod.default(arg);
      __extrasMod = mod;
    } finally {
      if (__extrasReady === pending) {
        __extrasReady = null;
        __extrasInitKey = undefined;
      }
    }
  })();
  __extrasReady = pending;
  return pending;
}
function __requireExtras(name) {
  if (__extrasMod) return __extrasMod;
  if (__extrasReady) {
    throw new Error(`@ifc-lite/wasm extras initialization is in progress; await initExtras() before using ${name}.`);
  }
  const nodeMod = __resolveNodeExtras();
  if (nodeMod) return nodeMod;
  throw new Error(`@ifc-lite/wasm extras module not initialized; await initExtras() before using ${name}.`);
}
function __wrapExtrasClass(name) {
  const earlyPrototype = {};
  // A bound function is constructable without an own prototype slot.
  const target = (function() {}).bind(null);
  delete target.name;
  delete target.length;
  const wrapper = new Proxy(target, {
    apply() { throw new TypeError(`Class constructor ${name} cannot be invoked without 'new'`); },
    construct(t, args, newTarget) {
      const cls = __requireExtras(name)[name];
      const prototype = newTarget === wrapper ? null : newTarget.prototype;
      const instance = new cls(...args);
      if (prototype && (typeof prototype === 'object' || typeof prototype === 'function')) {
        // A subclass declared before init extends the placeholder prototype.
        Object.setPrototypeOf(earlyPrototype, cls.prototype);
        Object.setPrototypeOf(instance, prototype);
      }
      return instance;
    },
    get(t, prop) {
      if (prop === Symbol.hasInstance) {
        return function(inst) {
          if (this === wrapper) return __extrasMod !== null && inst instanceof __extrasMod[name];
          return Function.prototype[Symbol.hasInstance].call(this, inst);
        };
      }
      if (prop === 'prototype') return __extrasMod ? __extrasMod[name].prototype : earlyPrototype;
      if (prop === 'name') return name;
      if (__extrasMod === null) {
        if (prop === 'then' || prop === '$$typeof' || prop === '__esModule' || typeof prop === 'symbol') {
          return undefined;
        }
        if (__FN_PROPS.has(prop)) {
          const val = Reflect.get(t, prop, t);
          // Bind function methods to the proxy so they still run its call and construction traps.
          return typeof val === 'function' && prop !== 'constructor' ? val.bind(wrapper) : val;
        }
      }
      const cls = __requireExtras(name)[name];
      return Reflect.get(cls, prop, cls);
    },
  });
  return wrapper;
}
for (const __m of ["calibrateAppearancePlane","catalogAppearance","createLandXmlTinStreamSession","diagnoseGeometry","doorTopology","exportCsv","exportDfjson","exportGlb","exportGlbFromMeshes","exportGlbNamedByGlobalId","exportHbjson","exportHbjsonWithStats","exportIfcx","exportJson","exportJsonld","exportKmzFromMeshes","exportLandXmlTerrain","exportMerged","exportObj","exportStep","exportUsd","extractSweptDiskDescriptions","extrusionDefinitions","inspectLandXmlAlignmentAtDistance","parseLandXmlSourceBytes","parseLandXmlSourceBytesWithOptions","parseLandXmlTinBytes","planAnnotationPlane","planAppearance","planCapturedMesh","planMapConversionNormalization","planMeshTransfer","planPageAppearance","planPdfFillAnnotation","planPointTransfer","planSectionExport","preparePdfVectorPage","probeLandXmlAlignmentAtDistance","probeLandXmlAlignmentAtStation","proposeScanElements","registerScanCorrespondences","segmentScanPoints","simplifyMeshes"]) {
  IfcAPI.prototype[__m] = function(...args) {
    if (!this || !this.__wbg_ptr) throw new Error('Attempt to use a moved value');
    const ext = new (__requireExtras(__m).IfcAPI)();
    let __async = false;
    let __threw = false;
    try {
      const res = ext[__m](...args);
      if (res && typeof res.then === 'function') {
        __async = true;
        return Promise.resolve(res).then(
          (val) => { ext.free(); return val; },
          (err) => { try { ext.free(); } catch { /* swallow-ok: preserve original WASM trap/error */ } throw err; },
        );
      }
      return res;
    } catch (err) {
      __threw = true;
      throw err;
    } finally {
      if (!__async) {
        if (__threw) {
          try { ext.free(); } catch { /* swallow-ok: preserve original WASM trap/error */ }
        } else {
          ext.free();
        }
      }
    }
  };
}
export function clashIntersectionSolid(...args) { return __requireExtras("clashIntersectionSolid").clashIntersectionSolid(...args); }
export function difference2d(...args) { return __requireExtras("difference2d").difference2d(...args); }
export function intersection2d(...args) { return __requireExtras("intersection2d").intersection2d(...args); }
export function meshOutline2d(...args) { return __requireExtras("meshOutline2d").meshOutline2d(...args); }
export function resolve2d(...args) { return __requireExtras("resolve2d").resolve2d(...args); }
export function splitMeshByZones(...args) { return __requireExtras("splitMeshByZones").splitMeshByZones(...args); }
export function traceScanOutline(...args) { return __requireExtras("traceScanOutline").traceScanOutline(...args); }
export function union2d(...args) { return __requireExtras("union2d").union2d(...args); }
export const ClashChunkWorker = __wrapExtrasClass("ClashChunkWorker");
export const ClashIntersectionSolidJs = __wrapExtrasClass("ClashIntersectionSolidJs");
export const ClashRunResult = __wrapExtrasClass("ClashRunResult");
export const ClashSession = __wrapExtrasClass("ClashSession");
export const Contours2D = __wrapExtrasClass("Contours2D");
export const LandXmlTinStreamSession = __wrapExtrasClass("LandXmlTinStreamSession");
export const MeshOutlineJs = __wrapExtrasClass("MeshOutlineJs");
export const ScanOutlineJs = __wrapExtrasClass("ScanOutlineJs");
export const SimplifiedMeshes = __wrapExtrasClass("SimplifiedMeshes");
export const SpacePlateHandle = __wrapExtrasClass("SpacePlateHandle");
export const ZonePieceJs = __wrapExtrasClass("ZonePieceJs");
export const ZoneSplitJs = __wrapExtrasClass("ZoneSplitJs");

// ifc-lite engine-binary marker (scripts/build-wasm.sh)
export const ENGINE_BINARY_URL = null;
