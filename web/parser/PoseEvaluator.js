import { DatReader } from './DatReader.js';

const BLOCK_ANIM = 0x2B;
const DATHEAD_SIZE = 8;
const BLOCK_PADDING = 8;
const DAT2B_HEADER_SIZE = 10;
const DAT2B_BONE_SIZE = 84;

function qMul(a, b) {
    const [ax, ay, az, aw] = a;
    const [bx, by, bz, bw] = b;
    return [
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    ];
}

function qRotate(q, v) {
    const [qx, qy, qz, qw] = q;
    const [vx, vy, vz] = v;
    const cx = qy * vz - qz * vy + qw * vx;
    const cy = qz * vx - qx * vz + qw * vy;
    const cz = qx * vy - qy * vx + qw * vz;
    return [
        vx + 2 * (qy * cz - qz * cy),
        vy + 2 * (qz * cx - qx * cz),
        vz + 2 * (qx * cy - qy * cx),
    ];
}

function poseToMatrix(q, t, s) {
    const [x, y, z, w] = q;
    const [tx, ty, tz] = t;
    const [sx, sy, sz] = s;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    return [
        (1 - yy - zz) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
        (xy - wz) * sy, (1 - xx - zz) * sy, (yz + wx) * sy, 0,
        (xz + wy) * sz, (yz - wx) * sz, (1 - xx - yy) * sz, 0,
        tx, ty, tz, 1,
    ];
}

function readPoolFloat(reader, poolBase, idx) {
    const bytePos = poolBase + idx * 4;
    if (bytePos < 0 || bytePos + 4 > reader.length)
        return 0;
    reader.seek(bytePos);
    return reader.readFloat32();
}

function parseAnimBlockAtFrame(reader, dataStart, frameIndex, out) {
    if (dataStart + DAT2B_HEADER_SIZE > reader.length)
        return;
    reader.seek(dataStart);
    reader.skip(2);
    const element = reader.readUint16();
    const frameCount = reader.readUint16();
    reader.readFloat32();
    if (element === 0 || frameCount === 0 || element > 500)
        return;
    const f = Math.min(Math.max(0, frameIndex), frameCount - 1);
    const poolBase = dataStart + DAT2B_HEADER_SIZE;
    for (let i = 0; i < element; i++) {
        const boneOffset = poolBase + i * DAT2B_BONE_SIZE;
        if (boneOffset + DAT2B_BONE_SIZE > reader.length)
            break;
        reader.seek(boneOffset);
        const boneIndex = reader.readInt32();
        const idxQtx = reader.readInt32();
        const idxQty = reader.readInt32();
        const idxQtz = reader.readInt32();
        const idxQtw = reader.readInt32();
        const qtx = reader.readFloat32();
        const qty = reader.readFloat32();
        const qtz = reader.readFloat32();
        const qtw = reader.readFloat32();
        const idxTx = reader.readInt32();
        const idxTy = reader.readInt32();
        const idxTz = reader.readInt32();
        const tx = reader.readFloat32();
        const ty = reader.readFloat32();
        const tz = reader.readFloat32();
        const idxSx = reader.readInt32();
        const idxSy = reader.readInt32();
        const idxSz = reader.readInt32();
        const sx = reader.readFloat32();
        const sy = reader.readFloat32();
        const sz = reader.readFloat32();
        if (idxQtx < 0)
            continue;
        const rx = idxQtx > 0 ? readPoolFloat(reader, poolBase, idxQtx + f) : qtx;
        const ry = idxQty > 0 ? readPoolFloat(reader, poolBase, idxQty + f) : qty;
        const rz = idxQtz > 0 ? readPoolFloat(reader, poolBase, idxQtz + f) : qtz;
        const rw = idxQtw > 0 ? readPoolFloat(reader, poolBase, idxQtw + f) : qtw;
        const rLen = Math.hypot(rx, ry, rz, rw);
        const rotation = rLen > 1e-6 ? [rx / rLen, ry / rLen, rz / rLen, rw / rLen] : [0, 0, 0, 1];
        const px = idxTx > 0 ? readPoolFloat(reader, poolBase, idxTx + f) : tx;
        const py = idxTy > 0 ? readPoolFloat(reader, poolBase, idxTy + f) : ty;
        const pz = idxTz > 0 ? readPoolFloat(reader, poolBase, idxTz + f) : tz;
        let scx = idxSx > 0 ? readPoolFloat(reader, poolBase, idxSx + f) : sx;
        let scy = idxSy > 0 ? readPoolFloat(reader, poolBase, idxSy + f) : sy;
        let scz = idxSz > 0 ? readPoolFloat(reader, poolBase, idxSz + f) : sz;
        if (idxSx === 0 && idxSy === 0 && idxSz === 0 && scx === 0 && scy === 0 && scz === 0) {
            scx = 1;
            scy = 1;
            scz = 1;
        }
        out.set(boneIndex, {
            rotation,
            translation: [px, py, pz],
            scale: [scx, scy, scz],
        });
    }
}

export function parseBattlePoseTracks(buffers, frameIndex = 0) {
    const tracks = new Map();
    for (const buffer of buffers) {
        const reader = new DatReader(buffer);
        let offset = 0;
        let blockCount = 0;
        while (offset < reader.length - DATHEAD_SIZE && blockCount < 512) {
            reader.seek(offset);
            const name = reader.readString(4).trim().toLowerCase();
            const packed = reader.readUint32();
            const type = packed & 0x7F;
            const nextUnits = (packed >> 7) & 0x7FFFF;
            const blockSize = nextUnits * 16;
            blockCount++;
            if (type === BLOCK_ANIM && name.startsWith('btl')) {
                parseAnimBlockAtFrame(reader, offset + DATHEAD_SIZE + BLOCK_PADDING, frameIndex, tracks);
            }
            if (nextUnits === 0)
                break;
            offset += blockSize;
            if (offset > reader.length)
                break;
        }
    }
    return tracks;
}

function sanitizeOverrides(skeleton, overrides) {
    if (!overrides || overrides.size === 0)
        return null;
    const bones = skeleton.bones;
    const clean = new Map();
    for (const [joint, target] of overrides) {
        if (joint < 0 || joint >= bones.length || target < 0 || target >= bones.length)
            continue;
        let a = target;
        for (let hops = 0; a >= 0 && a !== joint && hops <= bones.length; hops++) {
            a = bones[a]?.parentIndex ?? -1;
        }
        if (a === joint)
            continue;
        clean.set(joint, target);
    }
    return clean.size > 0 ? clean : null;
}

export function evaluatePoseMatrices(skeleton, tracks, parentOverrides = null, engaged = false) {
    const bones = skeleton.bones;
    const n = bones.length;
    const worldRot = new Array(n);
    const worldTrans = new Array(n);
    const worldScale = new Array(n);
    const computed = new Array(n).fill(false);
    let overrides = sanitizeOverrides(skeleton, parentOverrides);
    let missing = false;
    do {
        missing = false;
        let progressed = false;
        for (let i = 0; i < n; i++) {
            if (computed[i])
                continue;
            const override = overrides?.get(i);
            const sample = tracks?.get(i) ?? null;
            if (override !== undefined && (engaged || !sample)) {
                if (!computed[override]) {
                    missing = true;
                    continue;
                }
                worldRot[i] = worldRot[override];
                worldTrans[i] = worldTrans[override];
                worldScale[i] = [1, 1, 1];
                computed[i] = true;
                progressed = true;
                continue;
            }
            const parent = bones[i].parentIndex;
            if (parent >= 0 && !computed[parent]) {
                missing = true;
                continue;
            }
            let trans = [...bones[i].position];
            let rot = [...bones[i].rotation];
            let scale = [1, 1, 1];
            if (sample) {
                trans = [
                    trans[0] + sample.translation[0],
                    trans[1] + sample.translation[1],
                    trans[2] + sample.translation[2],
                ];
                rot = qMul(sample.rotation, rot);
                if (i !== 0)
                    scale = sample.scale;
            }
            if (i === 0) {
                trans = [-trans[2], trans[1], trans[0]];
            }
            if (parent < 0) {
                worldRot[i] = rot;
                worldTrans[i] = trans;
                worldScale[i] = scale;
            }
            else {
                const ps = worldScale[parent];
                const scaled = [
                    ps[0] * trans[0],
                    ps[1] * trans[1],
                    ps[2] * trans[2],
                ];
                const rotated = qRotate(worldRot[parent], scaled);
                const pt = worldTrans[parent];
                worldTrans[i] = [pt[0] + rotated[0], pt[1] + rotated[1], pt[2] + rotated[2]];
                worldScale[i] = [ps[0] * scale[0], ps[1] * scale[1], ps[2] * scale[2]];
                worldRot[i] = qMul(worldRot[parent], rot);
            }
            computed[i] = true;
            progressed = true;
        }
        if (missing && !progressed) {
            if (overrides) {
                overrides = null;
                continue;
            }
            for (let i = 0; i < n; i++) {
                if (computed[i])
                    continue;
                worldRot[i] = [0, 0, 0, 1];
                worldTrans[i] = [0, 0, 0];
                worldScale[i] = [1, 1, 1];
            }
            break;
        }
    } while (missing);
    const matrices = new Array(n);
    for (let i = 0; i < n; i++) {
        matrices[i] = poseToMatrix(worldRot[i], worldTrans[i], worldScale[i]);
    }
    return matrices;
}
