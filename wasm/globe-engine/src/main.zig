const std = @import("std");
const math = std.math;

const MAX_SITES: usize = 64;
const DEG2RAD: f64 = math.pi / 180.0;
const RAD2DEG: f64 = 180.0 / math.pi;

/// Fixed-layout shared linear-memory state (2,816 bytes, zero heap allocations).
/// JS creates typed-array views once at `ge_mem()` and never allocates per frame.
pub const State = extern struct {
    // 0..8
    magic: u32 = 0x314F4547, // 'GEO1' little-endian
    abi: u32 = 1,
    // 8..16
    n_sites: u32 = 0,
    flags: u32 = 0, // bit 0: reduced motion, bit 1: dragging
    // 16..24
    unix_ms: f64 = 0.0,
    // 24..40
    vw: f32 = 800.0,
    vh: f32 = 600.0,
    dpr: f32 = 1.0,
    fov_y_deg: f32 = 34.0,
    // 40..48
    subsolar_lat: f32 = 0.0,
    subsolar_lon: f32 = 0.0,
    // 48..60
    sun_dir: [3]f32 = .{ 1.0, 0.0, 0.0 },
    // 60..64
    visible_count: u32 = 0,
    // 64..76
    cam_lat: f32 = 18.0,
    cam_lon: f32 = 0.0,
    cam_dist: f32 = 3.05,
    // 76..88
    vel_lat: f32 = 0.0,
    vel_lon: f32 = 0.0,
    vel_dist: f32 = 0.0,
    // 88..100
    tgt_lat: f32 = 18.0,
    tgt_lon: f32 = 0.0,
    tgt_dist: f32 = 3.05,
    // 100..104
    omega: f32 = 4.6,
    // 104..116
    eye: [3]f32 = .{ 0.0, 0.0, 3.05 },
    // 116..128 (reserved padding to align view_proj at offset 128)
    _pad0: [3]f32 = .{ 0.0, 0.0, 0.0 },
    // 128..192 (column-major 4x4 viewProj matrix, 64 bytes)
    view_proj: [16]f32 = @splat(0),
    // 192..256 (hop staging & reserved)
    hop_final_dist: f32 = 3.05,
    hop_peak_dist: f32 = 3.05,
    hop_active: u32 = 0,
    _pad1: [13]f32 = @splat(0),
    // 256..512
    lat_deg: [MAX_SITES]f32 = @splat(0),
    // 512..768
    lon_deg: [MAX_SITES]f32 = @splat(0),
    // 768..1536 (3 * 64 = 192 f32)
    site_xyz: [MAX_SITES * 3]f32 = @splat(0),
    // 1536..1792
    sx: [MAX_SITES]f32 = @splat(0),
    // 1792..2048
    sy: [MAX_SITES]f32 = @splat(0),
    // 2048..2304
    depth: [MAX_SITES]f32 = @splat(0),
    // 2304..2560
    sun_elev_deg: [MAX_SITES]f32 = @splat(0),
    // 2560..2624 (0=night <-6, 1=twilight -6..0, 2=golden 0..6, 3=day >6)
    phase: [MAX_SITES]u8 = @splat(0),
    // 2624..2688 (0=culled, 1=dot, 2=dot+label, 3=merged into cluster)
    visibility: [MAX_SITES]u8 = @splat(0),
    // 2688..2752 (index of cluster leader when visibility == 3; cluster count - 1 for leader)
    cluster_info: [MAX_SITES]u8 = @splat(0),
    // 2752..2816 (higher = kept first during greedy declustering)
    priority: [MAX_SITES]u8 = @splat(0),
};

comptime {
    if (@sizeOf(State) != 2816) @compileError("State size mismatch");
    if (@offsetOf(State, "view_proj") != 128) @compileError("view_proj offset mismatch");
    if (@offsetOf(State, "lat_deg") != 256) @compileError("lat_deg offset mismatch");
    if (@offsetOf(State, "site_xyz") != 768) @compileError("site_xyz offset mismatch");
    if (@offsetOf(State, "sx") != 1536) @compileError("sx offset mismatch");
    if (@offsetOf(State, "sun_elev_deg") != 2304) @compileError("sun_elev_deg offset mismatch");
    if (@offsetOf(State, "phase") != 2560) @compileError("phase offset mismatch");
    if (@offsetOf(State, "priority") != 2752) @compileError("priority offset mismatch");
}

var state: State = .{};

fn clampF32(v: f32, lo: f32, hi: f32) f32 {
    return @max(lo, @min(hi, v));
}

fn wrapLonDeg(lon: f32) f32 {
    var x = lon;
    while (x > 180.0) x -= 360.0;
    while (x < -180.0) x += 360.0;
    return x;
}

/// Converts geographic (lat, lon) in degrees to unit sphere Cartesian matching Three.js SphereGeometry
/// where equirectangular u = 0.5 lands at lon = 0 (+x = lon 0, -z = lon +90E, +y = North).
fn latLonToXYZ(lat_deg: f64, lon_deg: f64) [3]f32 {
    const phi = lat_deg * DEG2RAD;
    const lam = lon_deg * DEG2RAD;
    const cp = @cos(phi);
    return .{
        @floatCast(cp * @cos(lam)),
        @floatCast(@sin(phi)),
        @floatCast(-cp * @sin(lam)),
    };
}

export fn ge_mem() u32 {
    return @intCast(@intFromPtr(&state));
}

export fn ge_init(n: u32) u32 {
    const count: usize = @min(@as(usize, n), MAX_SITES);
    state.n_sites = @intCast(count);
    for (0..count) |i| {
        const xyz = latLonToXYZ(@as(f64, state.lat_deg[i]), @as(f64, state.lon_deg[i]));
        state.site_xyz[i * 3 + 0] = xyz[0];
        state.site_xyz[i * 3 + 1] = xyz[1];
        state.site_xyz[i * 3 + 2] = xyz[2];
    }
    return state.n_sites;
}

/// USNO Approximate Solar Coordinates (~1 arcminute accuracy).
export fn ge_sun(unix_ms: f64) void {
    state.unix_ms = unix_ms;
    // Julian Date from Unix ms
    const jd = unix_ms / 86_400_000.0 + 2_440_587.5;
    const d = jd - 2_451_545.0;

    // Mean anomaly g and mean longitude q (degrees)
    const g_deg = @mod(357.529 + 0.98560028 * d, 360.0);
    const q_deg = @mod(280.459 + 0.98564736 * d, 360.0);
    const g = g_deg * DEG2RAD;

    // Geocentric apparent ecliptic longitude L (degrees)
    const l_deg = @mod(q_deg + 1.915 * @sin(g) + 0.020 * @sin(2.0 * g), 360.0);
    const l = l_deg * DEG2RAD;

    // Mean obliquity of the ecliptic epsilon
    const eps = (23.439 - 0.00000036 * d) * DEG2RAD;

    const sin_l = @sin(l);
    const cos_l = @cos(l);
    const ra_rad = math.atan2(@cos(eps) * sin_l, cos_l);
    const dec_rad = math.asin(@sin(eps) * sin_l);

    // Greenwich Mean Sidereal Time (hours -> degrees)
    const gmst_h = @mod(18.697374558 + 24.06570982441908 * d, 24.0);
    const ra_deg = ra_rad * RAD2DEG;
    var sub_lon = ra_deg - gmst_h * 15.0;
    while (sub_lon > 180.0) sub_lon -= 360.0;
    while (sub_lon < -180.0) sub_lon += 360.0;
    const sub_lat = dec_rad * RAD2DEG;

    state.subsolar_lat = @floatCast(sub_lat);
    state.subsolar_lon = @floatCast(sub_lon);

    const sun = latLonToXYZ(sub_lat, sub_lon);
    state.sun_dir = sun;

    const count: usize = @min(@as(usize, state.n_sites), MAX_SITES);
    for (0..count) |i| {
        const px = state.site_xyz[i * 3 + 0];
        const py = state.site_xyz[i * 3 + 1];
        const pz = state.site_xyz[i * 3 + 2];
        const dot = clampF32(px * sun[0] + py * sun[1] + pz * sun[2], -1.0, 1.0);
        const elev_deg: f32 = @floatCast(math.asin(@as(f64, dot)) * RAD2DEG);
        state.sun_elev_deg[i] = elev_deg;
        state.phase[i] = if (elev_deg < -6.0)
            0 // night
        else if (elev_deg < -0.833)
            1 // twilight
        else if (elev_deg < 6.0)
            2 // golden hour
        else
            3; // day
    }
}

export fn ge_fly_to(lat: f32, lon: f32, dist: f32) void {
    const target_lat = clampF32(lat, -82.0, 82.0);
    // Choose nearest equivalent longitude to avoid 300-deg wrap-around flights.
    const diff = wrapLonDeg(lon - state.cam_lon);
    const target_lon = state.cam_lon + diff;
    const target_dist = clampF32(dist, 1.25, 4.4);

    if ((state.flags & 1) != 0) {
        // Reduced motion: instant cut
        state.cam_lat = target_lat;
        state.cam_lon = wrapLonDeg(target_lon);
        state.cam_dist = target_dist;
        state.tgt_lat = state.cam_lat;
        state.tgt_lon = state.cam_lon;
        state.tgt_dist = target_dist;
        state.vel_lat = 0.0;
        state.vel_lon = 0.0;
        state.vel_dist = 0.0;
        state.hop_active = 0;
        return;
    }

    state.tgt_lat = target_lat;
    state.tgt_lon = target_lon;
    state.hop_final_dist = target_dist;

    const dlat = target_lat - state.cam_lat;
    const ang = @sqrt(dlat * dlat + diff * diff);
    if (ang > 55.0) {
        const lift = clampF32(@max(target_dist, 1.55 + (ang / 180.0) * 1.45), 1.45, 3.6);
        state.hop_peak_dist = lift;
        state.tgt_dist = lift;
        state.hop_active = 1;
    } else {
        state.tgt_dist = target_dist;
        state.hop_active = 0;
    }
}

export fn ge_orbit(dlat: f32, dlon: f32, dzoom: f32) void {
    state.cam_lat = clampF32(state.cam_lat + dlat, -82.0, 82.0);
    state.cam_lon = wrapLonDeg(state.cam_lon + dlon);
    state.cam_dist = clampF32(state.cam_dist + dzoom, 1.25, 4.4);
    state.tgt_lat = state.cam_lat;
    state.tgt_lon = state.cam_lon;
    state.tgt_dist = state.cam_dist;
    state.vel_lat = 0.0;
    state.vel_lon = 0.0;
    state.vel_dist = 0.0;
    state.hop_active = 0;
}

/// Exact closed-form critically-damped spring step (unconditionally stable for any dt).
fn springAxis(x: *f32, v: *f32, target: f32, omega: f32, dt: f32) void {
    const c1 = x.* - target;
    const c2 = v.* + omega * c1;
    const e = @exp(-omega * dt);
    x.* = target + (c1 + c2 * dt) * e;
    v.* = (v.* - omega * c2 * dt) * e;
}

/// Advances camera spring; returns 1 while still moving, 0 once settled.
export fn ge_step(dt_raw: f32) u32 {
    const dt = clampF32(dt_raw, 0.0, 0.1);
    if (dt <= 0.0) return 0;

    if (state.hop_active != 0) {
        const elat = state.tgt_lat - state.cam_lat;
        const elon = state.tgt_lon - state.cam_lon;
        if (@sqrt(elat * elat + elon * elon) < 22.0) {
            state.tgt_dist = state.hop_final_dist;
            state.hop_active = 0;
        }
    }

    const w = clampF32(state.omega, 1.0, 18.0);
    springAxis(&state.cam_lat, &state.vel_lat, state.tgt_lat, w, dt);
    springAxis(&state.cam_lon, &state.vel_lon, state.tgt_lon, w, dt);
    springAxis(&state.cam_dist, &state.vel_dist, state.tgt_dist, w, dt);

    const err = @abs(state.cam_lat - state.tgt_lat) +
        @abs(state.cam_lon - state.tgt_lon) +
        @abs(state.cam_dist - state.tgt_dist) * 20.0;
    const spd = @abs(state.vel_lat) + @abs(state.vel_lon) + @abs(state.vel_dist) * 20.0;

    if (err < 0.015 and spd < 0.015 and state.hop_active == 0) {
        state.cam_lat = state.tgt_lat;
        state.cam_lon = wrapLonDeg(state.tgt_lon);
        state.tgt_lon = state.cam_lon;
        state.cam_dist = state.tgt_dist;
        state.vel_lat = 0.0;
        state.vel_lon = 0.0;
        state.vel_dist = 0.0;
        return 0;
    }
    return 1;
}

fn normalize3(v: [3]f32) [3]f32 {
    const len = @sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
    if (len <= 1e-7) return .{ 0.0, 0.0, 1.0 };
    return .{ v[0] / len, v[1] / len, v[2] / len };
}

fn cross3(a: [3]f32, b: [3]f32) [3]f32 {
    return .{
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    };
}

fn dot3(a: [3]f32, b: [3]f32) f32 {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/// Computes eye position, column-major viewProj, horizon culling, screen projection,
/// and priority-ordered greedy declustering (26 CSS px radius).
export fn ge_project() u32 {
    const dir = latLonToXYZ(@as(f64, state.cam_lat), @as(f64, state.cam_lon));
    const eye: [3]f32 = .{
        dir[0] * state.cam_dist,
        dir[1] * state.cam_dist,
        dir[2] * state.cam_dist,
    };
    state.eye = eye;

    // LookAt(eye, origin, up=(0,1,0))
    const f = normalize3(.{ -eye[0], -eye[1], -eye[2] });
    const s = normalize3(cross3(f, .{ 0.0, 1.0, 0.0 }));
    const u = cross3(s, f);

    const view: [16]f32 = .{
        s[0], u[0], -f[0], 0.0,
        s[1], u[1], -f[1], 0.0,
        s[2], u[2], -f[2], 0.0,
        -dot3(s, eye), -dot3(u, eye), dot3(f, eye), 1.0,
    };

    const vw = @max(1.0, state.vw);
    const vh = @max(1.0, state.vh);
    const aspect = vw / vh;
    const fov_rad: f32 = @floatCast(@as(f64, clampF32(state.fov_y_deg, 15.0, 90.0)) * DEG2RAD);
    const tan_half = @tan(fov_rad * 0.5);
    const near: f32 = 0.05;
    const far: f32 = 25.0;

    const p00 = 1.0 / (aspect * tan_half);
    const p11 = 1.0 / tan_half;
    const p22 = -(far + near) / (far - near);
    const p32 = -(2.0 * far * near) / (far - near);

    // Multiply P * V (column-major)
    var vp: [16]f32 = @splat(0);
    for (0..4) |col| {
        const vx = view[col * 4 + 0];
        const vy = view[col * 4 + 1];
        const vz = view[col * 4 + 2];
        const vw_c = view[col * 4 + 3];
        vp[col * 4 + 0] = p00 * vx;
        vp[col * 4 + 1] = p11 * vy;
        vp[col * 4 + 2] = p22 * vz + p32 * vw_c;
        vp[col * 4 + 3] = -vz;
    }
    state.view_proj = vp;

    const count: usize = @min(@as(usize, state.n_sites), MAX_SITES);
    var order: [MAX_SITES]usize = undefined;
    for (0..count) |i| {
        order[i] = i;
        state.visibility[i] = 0;
        state.cluster_info[i] = 0;

        const px = state.site_xyz[i * 3 + 0];
        const py = state.site_xyz[i * 3 + 1];
        const pz = state.site_xyz[i * 3 + 2];

        // Front-hemisphere horizon visibility check: dot(p, eye) > 1.0 (with slight margin)
        const horizon = px * eye[0] + py * eye[1] + pz * eye[2];
        if (horizon <= 1.02) {
            state.sx[i] = -9999.0;
            state.sy[i] = -9999.0;
            state.depth[i] = 1.0;
            continue;
        }

        const cx = vp[0] * px + vp[4] * py + vp[8] * pz + vp[12];
        const cy = vp[1] * px + vp[5] * py + vp[9] * pz + vp[13];
        const cz = vp[2] * px + vp[6] * py + vp[10] * pz + vp[14];
        const cw = vp[3] * px + vp[7] * py + vp[11] * pz + vp[15];
        if (cw <= 1e-5) continue;

        const ndc_x = cx / cw;
        const ndc_y = cy / cw;
        const ndc_z = cz / cw;
        const screen_x = (ndc_x * 0.5 + 0.5) * vw;
        const screen_y = (0.5 - ndc_y * 0.5) * vh;

        state.sx[i] = screen_x;
        state.sy[i] = screen_y;
        state.depth[i] = ndc_z;

        if (screen_x >= -24.0 and screen_x <= vw + 24.0 and screen_y >= -24.0 and screen_y <= vh + 24.0) {
            state.visibility[i] = if (state.cam_dist < 2.25) 2 else 1;
        }
    }

    // Insertion-sort visible indices by priority descending (higher priority kept as cluster leader)
    for (1..count) |i| {
        const key = order[i];
        const key_pri = state.priority[key];
        var j: usize = i;
        while (j > 0 and state.priority[order[j - 1]] < key_pri) : (j -= 1) {
            order[j] = order[j - 1];
        }
        order[j] = key;
    }

    // Greedy screen-space declustering (26 CSS px when zoomed out, 16px when zoomed in)
    const min_sep: f32 = if (state.cam_dist < 1.85) 14.0 else 26.0;
    const min_sep_sq = min_sep * min_sep;
    var kept: [MAX_SITES]usize = undefined;
    var kept_count: usize = 0;

    for (0..count) |k| {
        const idx = order[k];
        if (state.visibility[idx] == 0) continue;
        // Priority >= 200 (selected station) is never folded into another cluster
        var merged = false;
        if (state.priority[idx] < 200) {
            for (0..kept_count) |m| {
                const leader = kept[m];
                const dx = state.sx[idx] - state.sx[leader];
                const dy = state.sy[idx] - state.sy[leader];
                if (dx * dx + dy * dy < min_sep_sq) {
                    state.visibility[idx] = 3;
                    state.cluster_info[idx] = @intCast(leader);
                    if (state.cluster_info[leader] < 250) {
                        state.cluster_info[leader] += 1;
                    }
                    merged = true;
                    break;
                }
            }
        }
        if (!merged) {
            kept[kept_count] = idx;
            kept_count += 1;
        }
    }

    state.visible_count = @intCast(kept_count);
    return state.visible_count;
}

export fn ge_pick(x: f32, y: f32) i32 {
    const count: usize = @min(@as(usize, state.n_sites), MAX_SITES);
    var best: i32 = -1;
    var best_d2: f32 = 24.0 * 24.0;
    for (0..count) |i| {
        if (state.visibility[i] != 1 and state.visibility[i] != 2) continue;
        const dx = state.sx[i] - x;
        const dy = state.sy[i] - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < best_d2) {
            best_d2 = d2;
            best = @intCast(i);
        }
    }
    return best;
}
