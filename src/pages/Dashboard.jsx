import React, { useEffect, useMemo, useState } from "react";
import { Card, Table, Tag, Skeleton } from "antd";
import http from "../api/http";
import dayjs from "dayjs";
import { useAuth } from "../auth/AuthContext";

function fmtMinutes(minutes) {
    const n = Number(minutes || 0);
    if (!n || n <= 0) return "0m";
    const h = Math.floor(n / 60);
    const m = n % 60;
    if (h > 0 && m > 0) return `${h}h${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
}

function getSortTime(r) {
    return r?.checkOut || r?.checkIn || r?.workDate || 0;
}

function mapAttendanceToActivity(r) {
    if (r?.late) {
        return {
            key: `attendance-${r.id}-late`,
            title: `Checked-in late ${r.checkIn ? dayjs(r.checkIn).format("DD/MM HH:mm") : dayjs(r.workDate).format("DD/MM")}`,
            subtitle: r.lateMinutes ? `Late ${fmtMinutes(r.lateMinutes)}` : "Late",
            tags: [{ color: "red", text: "Late" }],
            sortTime: getSortTime(r),
            note: r.note || "",
        };
    }

    if (r?.earlyLeave) {
        return {
            key: `attendance-${r.id}-early`,
            title: `Left early ${r.checkOut ? dayjs(r.checkOut).format("DD/MM HH:mm") : dayjs(r.workDate).format("DD/MM")}`,
            subtitle: r.earlyLeaveMinutes ? `Early leave ${fmtMinutes(r.earlyLeaveMinutes)}` : "Early leave",
            tags: [{ color: "orange", text: "Early" }],
            sortTime: getSortTime(r),
            note: r.note || "",
        };
    }

    if (r?.checkOut) {
        return {
            key: `attendance-${r.id}-checkout`,
            title: `Checked-out ${dayjs(r.checkOut).format("DD/MM HH:mm")}`,
            subtitle: r.note || "Completed workday",
            tags: [],
            sortTime: getSortTime(r),
            note: r.note || "",
        };
    }

    if (r?.checkIn) {
        return {
            key: `attendance-${r.id}-checkin`,
            title: `Checked-in ${dayjs(r.checkIn).format("DD/MM HH:mm")}`,
            subtitle: r.note || "Started workday",
            tags: [],
            sortTime: getSortTime(r),
            note: r.note || "",
        };
    }

    return {
        key: `attendance-${r.id}-default`,
        title: `Work date ${dayjs(r.workDate).format("DD/MM")}`,
        subtitle: r.note || "Attendance updated",
        tags: [],
        sortTime: getSortTime(r),
        note: r.note || "",
    };
}

export default function Dashboard() {
    const [loading, setLoading] = useState(true);
    const [rows, setRows] = useState([]);
    const [pendingCount, setPendingCount] = useState(0);

    const { user } = useAuth();
    const role = (user?.role || "USER").replace("ROLE_", "").toUpperCase();
    const isAdmin = role === "ADMIN";

    useEffect(() => {
        let mounted = true;

        (async () => {
            try {
                const from = dayjs().startOf("month").format("YYYY-MM-DD");
                const to = dayjs().endOf("month").format("YYYY-MM-DD");

                let headcountPromise = Promise.resolve({ data: [] });
                if (role === "ADMIN" || role === "HR" || role === "MANAGER") {
                    headcountPromise = http.get("/api/reports/headcount");
                }

                let leavePromise = Promise.resolve({ data: [] });
                if (role === "EMPLOYEE") {
                    leavePromise = http.get(`/api/leave/mine?from=${from}&to=${to}`);
                } else if (role === "MANAGER") {
                    leavePromise = http.get(`/api/leave/team?from=${from}&to=${to}`);
                } else if (role === "HR" || role === "ADMIN") {
                    leavePromise = http.get(`/api/leave/all?from=${from}&to=${to}`);
                }

                const [headcountRes, leaveRes] = await Promise.all([
                    headcountPromise,
                    leavePromise ?? Promise.resolve({ data: [] }),
                ]);

                if (!mounted) return;

                const headcountRows = headcountRes.data || [];
                const leaveRows = leaveRes?.data || [];

                setRows(headcountRows);
                setPendingCount(
                    leaveRows.filter((x) => (x?.status || "").toUpperCase() === "PENDING").length
                );
            } catch {
                if (!mounted) return;
                setRows([]);
                setPendingCount(0);
            } finally {
                if (!mounted) return;
                setLoading(false);
            }
        })();

        return () => {
            mounted = false;
        };
    }, [role]);

    const stats = useMemo(() => {
        const total = rows.reduce((s, x) => s + (Number(x.total) || 0), 0);
        const dept = rows.length;

        const pendingLabel =
            role === "EMPLOYEE"
                ? "My pending requests"
                : role === "MANAGER"
                    ? "Pending approvals"
                    : "Pending requests";

        return [
            { label: "Total headcount", value: total, tone: "indigo" },
            { label: "Departments", value: dept, tone: "green" },
            { label: pendingLabel, value: pendingCount, tone: "gray" },
        ];
    }, [rows, pendingCount, role]);

    const columns = [
        {
            title: "Department",
            dataIndex: "departmentName",
            key: "departmentName",
            render: (v) => <span style={{ fontWeight: 700 }}>{v}</span>,
        },
        {
            title: "Total",
            dataIndex: "total",
            key: "total",
            width: 110,
            render: (v) => <span style={{ fontWeight: 800 }}>{v}</span>,
        },
    ];

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <div style={styles.hero}>
                <div>
                    <div style={styles.kicker}>Welcome back</div>
                    <div style={styles.title}>Quick Overview</div>
                    <div style={styles.desc}>
                        Hệ thống quản lý nhân sự
                    </div>

                </div>

                <div style={styles.stats}>
                    {stats.map((s) => (
                        <div key={s.label} style={styles.statCard}>
                            <div style={styles.statLabel}>{s.label}</div>
                            <div style={styles.statValue}>{s.value}</div>
                            <div style={styles.statHint}>
                                {s.tone === "indigo" ? "Company-wide" : s.tone === "green" ? "Active units" : "This week"}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div style={styles.grid}>
                <Card style={styles.card} styles={{ body: { padding: 16 } }} title="Headcount by Department">
                    {loading ? (
                        <Skeleton active paragraph={{ rows: 6 }} />
                    ) : (
                        <Table
                            columns={columns}
                            dataSource={rows.map((r, i) => ({ ...r, key: i }))}
                            pagination={false}
                            size="middle"
                        />
                    )}
                </Card>

                <Card style={styles.card} styles={{ body: { padding: 16 } }} title="Recent activity">
                    {isAdmin ? <RecentActivity /> : <RecentAttendance />}
                </Card>
            </div>
        </div>
    );
}

function RecentActivity() {
    const [loading, setLoading] = React.useState(true);
    const [snapshot, setSnapshot] = React.useState(null);
    const [error, setError] = React.useState("");

    React.useEffect(() => {
        let mounted = true;

        (async () => {
            setLoading(true);
            setError("");
            try {
                const head = await http.get("/api/reports/headcount");
                const rows = head.data || [];
                const total = rows.reduce((s, x) => s + (Number(x.total) || 0), 0);

                const top = rows
                    .slice()
                    .sort((a, b) => (Number(b.total) || 0) - (Number(a.total) || 0))
                    .slice(0, 5);

                if (!mounted) return;
                setSnapshot({ total, top, deptCount: rows.length });
            } catch (e) {
                if (!mounted) return;
                setError(e?.response?.data?.message || "Cannot load activity");
                setSnapshot(null);
            } finally {
                if (!mounted) return;
                setLoading(false);
            }
        })();

        return () => {
            mounted = false;
        };
    }, []);

    if (loading) return <Skeleton active paragraph={{ rows: 6 }} />;

    if (error) {
        return <div style={{ color: "#b42318", fontSize: 13 }}>{error}</div>;
    }

    if (!snapshot) {
        return <div style={{ color: "#667085" }}>No recent activity.</div>;
    }

    return (
        <div style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Tag style={{ borderRadius: 999, padding: "4px 10px" }}>Total employees: <b>{snapshot.total}</b></Tag>
                <Tag style={{ borderRadius: 999, padding: "4px 10px" }}>Departments: <b>{snapshot.deptCount}</b></Tag>
                <Tag style={{ borderRadius: 999, padding: "4px 10px" }}>Top departments (by headcount)</Tag>
            </div>

            <div style={{ display: "grid", gap: 8 }}>
                {snapshot.top.map((d, idx) => (
                    <div
                        key={idx}
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            padding: "10px 12px",
                            borderRadius: 14,
                            border: "1px solid rgba(15,23,42,0.08)",
                            background: "rgba(255,255,255,0.8)",
                        }}
                    >
                        <div style={{ fontWeight: 800, color: "#0f172a" }}>{d.departmentName}</div>
                        <div style={{ fontWeight: 900, color: "#0f172a" }}>{d.total}</div>
                    </div>
                ))}
            </div>

        </div>
    );
}

function RecentAttendance() {
    const [loading, setLoading] = React.useState(true);
    const [items, setItems] = React.useState([]);
    const [error, setError] = React.useState("");

    React.useEffect(() => {
        let mounted = true;
        (async () => {
            setLoading(true);
            setError("");
            try {
                const from = dayjs().startOf("month").format("YYYY-MM-DD");
                const to = dayjs().endOf("month").format("YYYY-MM-DD");
                const res = await http.get(`/api/attendance/mine?from=${from}&to=${to}`);

                const list = (res.data || [])
                    .map(mapAttendanceToActivity)
                    .slice()
                    .sort((a, b) => {
                        const ta = new Date(a?.sortTime || 0).getTime();
                        const tb = new Date(b?.sortTime || 0).getTime();
                        return tb - ta;
                    })
                    .slice(0, 8);

                if (!mounted) return;
                setItems(list);
            } catch (e) {
                if (!mounted) return;
                setError(e?.response?.data?.message || "Cannot load attendance activity");
            } finally {
                if (!mounted) return;
                setLoading(false);
            }
        })();

        return () => { mounted = false; };
    }, []);

    if (loading) return <Skeleton active paragraph={{ rows: 6 }} />;
    if (error) return <div style={{ color: "#b42318", fontSize: 13 }}>{error}</div>;
    if (!items.length) return <div style={{ color: "#667085" }}>No attendance activity this month.</div>;

    return (
        <div style={{ display: "grid", gap: 10 }}>
            {items.map((item) => (
                <div
                    key={item.key}
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "10px 12px",
                        borderRadius: 14,
                        border: "1px solid rgba(15,23,42,0.08)",
                        background: "rgba(255,255,255,0.8)",
                    }}
                >
                    <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 800, color: "#0f172a" }}>{item.title}</div>

                        <div style={{ fontSize: 12, color: "#667085", marginTop: 2 }}>
                            {item.subtitle}
                        </div>

                        {item.note ? (
                            <div
                                style={{
                                    fontSize: 12,
                                    color: "#667085",
                                    marginTop: 4,
                                    whiteSpace: "nowrap",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                }}
                            >
                                Note: {item.note}
                            </div>
                        ) : null}
                    </div>

                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        {(item.tags || []).map((t) => (
                            <Tag key={`${item.key}-${t.text}`} color={t.color}>
                                {t.text}
                            </Tag>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

const styles = {
    hero: {
        borderRadius: 20,
        padding: 18,
        border: "1px solid rgba(15,23,42,0.08)",
        background:
            "linear-gradient(135deg, rgba(99,102,241,0.14) 0%, rgba(34,197,94,0.10) 55%, rgba(255,255,255,0.55) 100%)",
        display: "grid",
        gridTemplateColumns: "1.1fr 0.9fr",
        gap: 14,
        alignItems: "stretch",
    },
    kicker: { fontSize: 12, color: "#475467", fontWeight: 700 },
    title: { fontSize: 22, fontWeight: 900, color: "#0f172a", marginTop: 4 },
    desc: { color: "#334155", marginTop: 6, maxWidth: 560 },
    chips: { marginTop: 12, display: "flex", flexWrap: "wrap", gap: 8 },
    chip: {
        borderRadius: 999,
        border: "1px solid rgba(15,23,42,0.10)",
        background: "rgba(255,255,255,0.7)",
        padding: "4px 10px",
        fontWeight: 700,
    },
    stats: {
        display: "grid",
        gridTemplateColumns: "repeat(3, 1fr)",
        gap: 10,
        alignContent: "start",
    },
    statCard: {
        borderRadius: 18,
        border: "1px solid rgba(15,23,42,0.08)",
        background: "rgba(255,255,255,0.75)",
        padding: 12,
    },
    statLabel: { fontSize: 12, color: "#667085", fontWeight: 700 },
    statValue: { fontSize: 22, fontWeight: 900, color: "#0f172a", marginTop: 6 },
    statHint: { fontSize: 12, color: "#475467", marginTop: 2 },

    grid: {
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: 14,
    },
    card: {
        borderRadius: 18,
        border: "1px solid rgba(15,23,42,0.08)",
        background: "rgba(255,255,255,0.75)",
    },
};