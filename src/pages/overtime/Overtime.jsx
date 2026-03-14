import React, { useEffect, useMemo, useState } from "react";
import {
    Button,
    Card,
    DatePicker,
    Form,
    Input,
    Table,
    Tag,
    Tabs,
    TimePicker,
    InputNumber,
    Modal,
    message,
} from "antd";
import dayjs from "dayjs";
import http from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

const { RangePicker } = DatePicker;

export default function Overtime() {
    const { user } = useAuth();
    const role = (user?.role || "USER").replace("ROLE_", "").toUpperCase();

    const isAdmin = role === "ADMIN";
    const isHR = role === "HR";
    const isManager = role === "MANAGER";
    const isEmployeeLike = ["EMPLOYEE", "MANAGER", "HR"].includes(role);

    const [mode, setMode] = useState(isAdmin || isHR ? "company" : "mine");
    const [range, setRange] = useState([dayjs().startOf("month"), dayjs().endOf("month")]);
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(false);

    const [openCreate, setOpenCreate] = useState(false);
    const [saving, setSaving] = useState(false);
    const [createForm] = Form.useForm();

    const fromTo = () => ({
        from: range[0].format("YYYY-MM-DD"),
        to: range[1].format("YYYY-MM-DD"),
    });

    const load = async () => {
        setLoading(true);
        try {
            const { from, to } = fromTo();

            if (mode === "company") {
                const res = await http.get(`/api/overtime/all?from=${from}&to=${to}`);
                setRows(res.data || []);
                return;
            }

            if (mode === "team") {
                const res = await http.get(`/api/overtime/team?from=${from}&to=${to}`);
                setRows(res.data || []);
                return;
            }

            const res = await http.get(`/api/overtime/mine?from=${from}&to=${to}`);
            setRows(res.data || []);
        } catch (e) {
            message.error(e?.response?.data?.message || "Load overtime failed");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode]);

    const createOt = async () => {
        try {
            const v = await createForm.validateFields();
            setSaving(true);

            await http.post("/api/overtime", {
                workDate: v.workDate.format("YYYY-MM-DD"),
                startTime: v.startTime.format("HH:mm"),
                endTime: v.endTime.format("HH:mm"),
                breakMinutes: v.breakMinutes ?? 0,
                reason: v.reason || null,
            });

            message.success("Created OT request");
            setOpenCreate(false);
            createForm.resetFields();
            load();
        } catch (e) {
            if (e?.errorFields) return;
            message.error(e?.response?.data?.message || "Create OT failed");
        } finally {
            setSaving(false);
        }
    };

    const decide = async (id, decision) => {
        if (!(mode === "team" && isManager)) {
            message.info("Only manager can approve/reject");
            return;
        }
        try {
            setSaving(true);
            await http.post(`/api/overtime/${id}/decision`, {
                decision,
                note: null,
            });
            message.success(`${decision} success`);
            load();
        } catch (e) {
            message.error(e?.response?.data?.message || "Decision failed");
        } finally {
            setSaving(false);
        }
    };

    const columns = useMemo(() => {
        const statusTag = (s) => {
            const v = (s || "").toUpperCase();
            if (v === "APPROVED") return <Tag color="green">APPROVED</Tag>;
            if (v === "REJECTED") return <Tag color="red">REJECTED</Tag>;
            return <Tag color="gold">PENDING</Tag>;
        };

        const base = [
            { title: "Work Date", dataIndex: "workDate", width: 120 },
            { title: "Start", dataIndex: "startTime", width: 100 },
            { title: "End", dataIndex: "endTime", width: 100 },
            { title: "Break (min)", dataIndex: "breakMinutes", width: 110, render: (v) => v ?? 0 },
            { title: "OT (min)", dataIndex: "otMinutes", width: 100 },
            { title: "Status", dataIndex: "status", width: 120, render: statusTag },
            { title: "Reason", dataIndex: "reason" },
        ];

        const withEmp = [
            { title: "Emp Code", dataIndex: "employeeCode", width: 140 },
            { title: "Full Name", dataIndex: "employeeName", width: 220 },
            { title: "Department", dataIndex: "departmentName", width: 180, render: (v) => v || "-" },
            ...base,
        ];

        const canApprove = (mode === "team" && isManager);

        if (mode === "team" || mode === "company") {
            return [
                ...withEmp,
                canApprove
                    ? {
                        title: "Actions",
                        width: 180,
                        render: (_, r) => {
                            const st = (r?.status || "").toUpperCase();

                            if (st !== "PENDING") {
                                return <span style={{ color: "#667085" }}>Processed</span>;
                            }

                            return (
                                <div style={{ display: "flex", gap: 8 }}>
                                    <Button
                                        size="small"
                                        type="primary"
                                        loading={saving}
                                        onClick={() => decide(r.id, "APPROVE")}
                                    >
                                        Approve
                                    </Button>
                                    <Button
                                        size="small"
                                        danger
                                        loading={saving}
                                        onClick={() => decide(r.id, "REJECT")}
                                    >
                                        Reject
                                    </Button>
                                </div>
                            );
                        },
                    }
                    : null,
            ].filter(Boolean);
        }

        return base;
    }, [mode, isManager, saving]);

    const tabsItems = useMemo(() => {
        const items = [];
        if (isEmployeeLike && !isAdmin) items.push({ key: "mine", label: "My OT requests" });
        if (isManager) items.push({ key: "team", label: "Team approvals" });
        if (isHR || isAdmin) items.push({ key: "company", label: "Company OT requests" });
        return items;
    }, [isAdmin, isEmployeeLike, isManager, isHR]);

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <Card
                title={
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                        Overtime <Tag color={isAdmin ? "red" : isHR ? "blue" : isManager ? "gold" : "green"}>{role}</Tag>
                    </div>
                }
                extra={
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                        <RangePicker value={range} onChange={(v) => setRange(v)} allowClear={false} />
                        <Button onClick={load} loading={loading}>Refresh</Button>

                        {mode === "mine" && isEmployeeLike && !isAdmin && (
                            <Button type="primary" onClick={() => setOpenCreate(true)}>
                                New OT request
                            </Button>
                        )}
                    </div>
                }
            >
                <Tabs activeKey={mode} onChange={setMode} items={tabsItems} />
            </Card>

            <Card
                title={
                    mode === "mine"
                        ? "My overtime requests"
                        : mode === "team"
                            ? "Team OT approvals"
                            : "Company overtime requests"
                }
            >
                <Table
                    rowKey="id"
                    loading={loading}
                    dataSource={rows}
                    columns={columns}
                    pagination={{ pageSize: 10 }}
                    scroll={{ x: "max-content" }}
                />
            </Card>

            <Modal
                title="Create overtime request"
                open={openCreate}
                onCancel={() => setOpenCreate(false)}
                onOk={createOt}
                confirmLoading={saving}
                okText="Create"
            >
                <Form form={createForm} layout="vertical">
                    <Form.Item label="Work date" name="workDate" rules={[{ required: true }]}>
                        <DatePicker style={{ width: "100%" }} />
                    </Form.Item>

                    <Form.Item label="Start time" name="startTime" rules={[{ required: true }]}>
                        <TimePicker format="HH:mm" style={{ width: "100%" }} />
                    </Form.Item>

                    <Form.Item label="End time" name="endTime" rules={[{ required: true }]}>
                        <TimePicker format="HH:mm" style={{ width: "100%" }} />
                    </Form.Item>

                    <Form.Item label="Break minutes" name="breakMinutes" initialValue={0}>
                        <InputNumber min={0} style={{ width: "100%" }} />
                    </Form.Item>

                    <Form.Item label="Reason" name="reason" rules={[{ required: true, message: "Reason is required" }]}>
                        <Input.TextArea rows={3} placeholder="e.g. urgent deployment / production support..." />
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
}