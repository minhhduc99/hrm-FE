import React, { useEffect, useMemo, useState } from "react";
import {
    Button,
    Card,
    DatePicker,
    Divider,
    Form,
    Input,
    Modal,
    Select,
    Space,
    Switch,
    Table,
    Tabs,
    Tag,
    message,
    Popconfirm,
} from "antd";
import dayjs from "dayjs";
import http from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

export default function Benefits() {
    const { user } = useAuth();
    const role = (user?.role || "USER").replace("ROLE_", "").toUpperCase();

    const isHR = role === "HR";
    const isAdmin = role === "ADMIN";
    const canCompany = isHR || isAdmin; // catalog + assignments
    const canMine = !isAdmin; // EMPLOYEE/MANAGER/HR (admin không có employeeId)

    // tabs: mine | catalog | assignments
    const defaultMode = canCompany ? "catalog" : "mine";
    const [mode, setMode] = useState(defaultMode);

    // loading
    const [loading, setLoading] = useState(false);

    // data
    const [catalog, setCatalog] = useState([]);
    const [mine, setMine] = useState([]);

    // employees for assignment dropdown
    const [employees, setEmployees] = useState([]);
    const [selectedEmployeeId, setSelectedEmployeeId] = useState(null);
    const [employeeBenefits, setEmployeeBenefits] = useState([]);
    const [loadingAssignList, setLoadingAssignList] = useState(false);

    // ===== Catalog modal (HR only) =====
    const [openUpsert, setOpenUpsert] = useState(false);
    const [upserting, setUpserting] = useState(false);
    const [editingBenefit, setEditingBenefit] = useState(null);
    const [upsertForm] = Form.useForm();

    // ===== Assign modal (HR only) =====
    const [openAssign, setOpenAssign] = useState(false);
    const [assigning, setAssigning] = useState(false);
    const [assignForm] = Form.useForm();

    // guard mode
    useEffect(() => {
        if (!canCompany && (mode === "catalog" || mode === "assignments")) setMode("mine");
        if (!canMine && mode === "mine") setMode("catalog");
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [role]);

    const roleTag = useMemo(() => {
        const c = isAdmin ? "red" : isHR ? "blue" : "green";
        return <Tag color={c}>{role}</Tag>;
    }, [role, isAdmin, isHR]);

    // ===== Loaders =====
    const loadCatalog = async () => {
        if (!canCompany) return;
        const res = await http.get("/api/benefits");
        setCatalog(res.data || []);
    };

    const loadMine = async () => {
        if (!canMine) return;
        const res = await http.get("/api/benefits/mine");
        setMine(res.data || []);
    };

    const loadEmployees = async () => {
        if (!canCompany) return;
        // Manager cũng gọi được endpoint này theo BE, nhưng tab assignments chỉ HR/Admin
        const res = await http.get("/api/org/employees");
        setEmployees(res.data || []);
    };

    const loadEmployeeBenefits = async (employeeId) => {
        if (!canCompany || !employeeId) {
            setEmployeeBenefits([]);
            return;
        }
        setLoadingAssignList(true);
        try {
            const res = await http.get(`/api/benefits/employee/${employeeId}`);
            setEmployeeBenefits(res.data || []);
        } catch (e) {
            message.error(e?.response?.data?.message || "Load employee benefits failed");
            setEmployeeBenefits([]);
        } finally {
            setLoadingAssignList(false);
        }
    };

    const load = async () => {
        setLoading(true);
        try {
            if (mode === "mine") {
                await loadMine();
                setCatalog([]);
                return;
            }

            if (mode === "catalog") {
                await loadCatalog();
                setMine([]);
                return;
            }

            if (mode === "assignments") {
                // cần catalog + employee list
                await Promise.all([loadCatalog(), loadEmployees()]);
                // nếu đã chọn employee -> load assignments
                if (selectedEmployeeId) await loadEmployeeBenefits(selectedEmployeeId);
                setMine([]);
                return;
            }
        } catch (e) {
            message.error(e?.response?.data?.message || "Load benefits failed");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, role]);

    // ===== Tabs items =====
    const tabs = useMemo(() => {
        const items = [];
        if (canMine) items.push({ key: "mine", label: "My benefits" });
        if (canCompany) items.push({ key: "catalog", label: "Benefit catalog" });
        if (canCompany) items.push({ key: "assignments", label: "Assignments" });
        return items.length ? items : [{ key: "mine", label: "My benefits" }];
    }, [canCompany, canMine]);

    // ===== Catalog actions =====
    const openCreate = () => {
        setEditingBenefit(null);
        upsertForm.resetFields();
        upsertForm.setFieldsValue({ active: true });
        setOpenUpsert(true);
    };

    const openEdit = (b) => {
        setEditingBenefit(b);
        upsertForm.setFieldsValue({
            code: b?.code || "",
            name: b?.name || "",
            description: b?.description || "",
            active: !!b?.active,
        });
        setOpenUpsert(true);
    };

    const submitUpsert = async () => {
        if (!isHR) return;
        try {
            const v = await upsertForm.validateFields();
            setUpserting(true);

            const payload = {
                id: editingBenefit?.id ?? null,
                code: (v.code || "").trim().toUpperCase(),
                name: (v.name || "").trim(),
                description: v.description || null,
                active: !!v.active,
            };

            await http.put("/api/benefits", payload);
            message.success(editingBenefit ? "Updated benefit" : "Created benefit");

            setOpenUpsert(false);
            setEditingBenefit(null);
            upsertForm.resetFields();

            await loadCatalog();
        } catch (e) {
            if (e?.errorFields) return;
            message.error(e?.response?.data?.message || "Save benefit failed");
        } finally {
            setUpserting(false);
        }
    };

    const toggleActive = async (b, next) => {
        if (!isHR) return;
        try {
            // optimistic
            setCatalog((prev) =>
                (prev || []).map((x) => (x.id === b.id ? { ...x, active: next } : x))
            );

            await http.put("/api/benefits", {
                id: b.id,
                code: b.code,
                name: b.name,
                description: b.description ?? null,
                active: !!next,
            });

            message.success(`Benefit ${next ? "activated" : "deactivated"}`);
        } catch (e) {
            message.error(e?.response?.data?.message || "Update active failed");
            // rollback by reloading
            await loadCatalog();
        }
    };

    // ===== Assign actions =====
    const openAssignModal = () => {
        if (!isHR) return;
        if (!selectedEmployeeId) {
            message.warning("Please select an employee first.");
            return;
        }
        assignForm.resetFields();
        assignForm.setFieldsValue({
            employeeId: selectedEmployeeId,
            startDate: dayjs(),
        });
        setOpenAssign(true);
    };

    const submitAssign = async () => {
        if (!isHR) return;
        try {
            const v = await assignForm.validateFields();
            setAssigning(true);

            const payload = {
                employeeIds: v.employeeIds,
                benefitIds: v.benefitIds,
                startDate: v.startDate.format("YYYY-MM-DD"),
                endDate: v.endDate ? v.endDate.format("YYYY-MM-DD") : null,
                note: v.note || null,
                skipIfExists: v.skipIfExists ?? true,
            };

            const res = await http.post("/api/benefits/assign/bulk", payload);

            message.success(
                `Done: created ${res.data.created}, skipped ${res.data.skipped}, errors ${res.data.error}`
            );

            // nếu muốn xem lỗi chi tiết:
            if (res.data?.errors?.length) console.log("Bulk assign errors:", res.data.errors);

            setOpenAssign(false);
            assignForm.resetFields();

            // reload assignment list nếu đang ở tab assignments và đã chọn employee
            if (mode === "assignments" && selectedEmployeeId) await loadEmployeeBenefits(selectedEmployeeId);

        } catch (e) {
            if (e?.errorFields) return;
            message.error(e?.response?.data?.message || "Bulk assign failed");
        } finally {
            setAssigning(false);
        }
    };

    // ===== Tables =====
    const colsCatalog = useMemo(() => {
        return [
            { title: "Code", dataIndex: "code", width: 140 },
            { title: "Name", dataIndex: "name", width: 260 },
            {
                title: "Active",
                dataIndex: "active",
                width: 140,
                render: (_, r) => (
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                        <Tag color={r.active ? "green" : "default"}>{r.active ? "ACTIVE" : "OFF"}</Tag>
                        <Switch
                            checked={!!r.active}
                            disabled={!isHR}
                            onChange={(v) => toggleActive(r, v)}
                        />
                    </div>
                ),
            },
            { title: "Description", dataIndex: "description" },
            isHR
                ? {
                    title: "Actions",
                    width: 130,
                    fixed: "right",
                    render: (_, r) => (
                        <Button size="small" onClick={() => openEdit(r)}>
                            Edit
                        </Button>
                    ),
                }
                : null,
        ].filter(Boolean);
    }, [isHR]);

    const removeAssignment = async (id) => {
        try {
            await http.delete(`/api/benefits/assignments/${id}`);
            message.success("Deleted assignment");

            if (selectedEmployeeId) {
                await loadEmployeeBenefits(selectedEmployeeId);
            } else {
                setEmployeeBenefits([]);
            }
        } catch (e) {
            message.error(e?.response?.data?.message || "Delete failed");
        }
    };

    const colsMine = useMemo(
        () => [
            { title: "Benefit", dataIndex: "benefitName", width: 260 },
            { title: "Start", dataIndex: "startDate", width: 130 },
            { title: "End", dataIndex: "endDate", width: 130, render: (v) => v || "-" },
            { title: "Note", dataIndex: "note" },
        ],
        []
    );

    const colsEmployeeBenefits = useMemo(
        () => [
            { title: "Benefit", dataIndex: "benefitName", width: 260 },
            { title: "Start", dataIndex: "startDate", width: 130 },
            { title: "End", dataIndex: "endDate", width: 130, render: (v) => v || "-" },
            { title: "Note", dataIndex: "note" },
            isHR
                ? {
                    title: "Actions",
                    width: 120,
                    fixed: "right",
                    render: (_, r) => (
                        <Popconfirm
                            title="Delete this assignment?"
                            onConfirm={() => removeAssignment(r.id)}
                            okText="Delete"
                            cancelText="Cancel"
                        >
                            <Button danger size="small">Delete</Button>
                        </Popconfirm>
                    ),
                }
                : null,
        ].filter(Boolean),
        [isHR]
    );

    const activeCatalogOptions = useMemo(() => {
        return (catalog || [])
            .filter((b) => b.active)
            .map((b) => ({ value: b.id, label: `${b.code} - ${b.name}` }));
    }, [catalog]);

    const employeeOptions = useMemo(() => {
        return (employees || []).map((e) => ({
            value: e.id,
            label: `${e.employeeCode || e.id} - ${e.fullName}`,
        }));
    }, [employees]);

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <Card
                title={
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                        Benefits {roleTag}
                    </div>
                }
                extra={
                    <Space wrap>
                        <Button onClick={load} loading={loading}>
                            Refresh
                        </Button>

                        {mode === "catalog" && isHR ? (
                            <Button type="primary" onClick={openCreate}>
                                New benefit
                            </Button>
                        ) : null}

                        {mode === "assignments" && isHR ? (
                            <Button type="primary" onClick={openAssignModal}>
                                Assign benefit
                            </Button>
                        ) : null}
                    </Space>
                }
            >
                <Tabs activeKey={mode} onChange={setMode} items={tabs} />
            </Card>

            {/* ===== Mine ===== */}
            {mode === "mine" && canMine && (
                <Card title="My benefits">
                    <Table
                        rowKey="id"
                        loading={loading}
                        dataSource={mine}
                        columns={colsMine}
                        pagination={{ pageSize: 10 }}
                    />
                </Card>
            )}

            {/* ===== Catalog ===== */}
            {mode === "catalog" && canCompany && (
                <Card
                    title="Benefit catalog"
                    extra={
                        isAdmin ? <div style={{ fontSize: 12, color: "#667085" }}>Admin is read-only</div> : null
                    }
                >
                    <Table
                        rowKey="id"
                        loading={loading}
                        dataSource={catalog}
                        columns={colsCatalog}
                        scroll={{ x: 980 }}
                        pagination={{ pageSize: 10 }}
                    />
                    <div style={{ marginTop: 8, fontSize: 12, color: "#667085" }}>
                        * Catalog dùng để quản lý danh mục phúc lợi. Assign theo nhân viên sẽ nằm ở tab <b>Assignments</b>.
                    </div>
                </Card>
            )}

            {/* ===== Assignments ===== */}
            {mode === "assignments" && canCompany && (
                <Card title="Assignments (by employee)">
                    <div style={{ display: "grid", gap: 10 }}>
                        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                            <div style={{ fontWeight: 800 }}>Employee</div>
                            <Select
                                style={{ width: 360 }}
                                placeholder="Select employee"
                                options={employeeOptions}
                                showSearch
                                optionFilterProp="label"
                                value={selectedEmployeeId}
                                onChange={(v) => {
                                    setSelectedEmployeeId(v);
                                    loadEmployeeBenefits(v);
                                }}
                                allowClear
                            />
                        </div>

                        <Divider style={{ margin: "6px 0" }} />

                        {!selectedEmployeeId ? (
                            <div style={{ color: "#667085" }}>Pick an employee to view assigned benefits.</div>
                        ) : (
                            <Table
                                rowKey="id"
                                loading={loadingAssignList}
                                dataSource={employeeBenefits}
                                columns={colsEmployeeBenefits}
                                pagination={{ pageSize: 10 }}
                            />
                        )}

                    </div>
                </Card>
            )}

            {/* ===== Upsert catalog modal (HR) ===== */}
            <Modal
                title={editingBenefit ? `Edit benefit: ${editingBenefit.code}` : "Create benefit"}
                open={openUpsert}
                onCancel={() => setOpenUpsert(false)}
                onOk={submitUpsert}
                okText="Save"
                confirmLoading={upserting}
                okButtonProps={{ disabled: !isHR }}
                destroyOnClose
            >
                <Form form={upsertForm} layout="vertical">
                    <Form.Item
                        label="Code"
                        name="code"
                        rules={[
                            { required: true, message: "Code is required" },
                            { max: 50, message: "Max 50 chars" },
                        ]}
                    >
                        <Input placeholder="e.g. HEALTH_INSURANCE" />
                    </Form.Item>

                    <Form.Item label="Name" name="name" rules={[{ required: true, message: "Name is required" }]}>
                        <Input placeholder="e.g. Health Insurance" />
                    </Form.Item>

                    <Form.Item label="Description" name="description">
                        <Input.TextArea rows={3} placeholder="Optional" />
                    </Form.Item>

                    <Form.Item label="Active" name="active" valuePropName="checked" initialValue={true}>
                        <Switch disabled={!isHR} />
                    </Form.Item>

                    {!isHR ? (
                        <div style={{ fontSize: 12, color: "#b42318" }}>Only HR can edit catalog.</div>
                    ) : null}
                </Form>
            </Modal>

            {/* ===== Assign modal (HR) ===== */}
            <Modal
                title="Assign benefit (HR)"
                open={openAssign}
                onCancel={() => setOpenAssign(false)}
                onOk={submitAssign}
                okText="Assign"
                confirmLoading={assigning}
                okButtonProps={{ disabled: !isHR }}
                destroyOnClose
            >
                <Form form={assignForm} layout="vertical">
                    <Form.Item label="Employees" name="employeeIds" rules={[{ required: true }]}>
                        <Select
                            mode="multiple"
                            options={employeeOptions}
                            showSearch
                            optionFilterProp="label"
                            placeholder="Select one or more employees"
                        />
                    </Form.Item>

                    <Form.Item label="Benefits" name="benefitIds" rules={[{ required: true }]}>
                        <Select
                            mode="multiple"
                            options={activeCatalogOptions}
                            showSearch
                            optionFilterProp="label"
                            placeholder="Select one or more benefits"
                        />
                    </Form.Item>

                    <Form.Item label="Start date" name="startDate" rules={[{ required: true }]}>
                        <DatePicker style={{ width: "100%" }} />
                    </Form.Item>

                    <Form.Item label="End date (optional)" name="endDate">
                        <DatePicker style={{ width: "100%" }} />
                    </Form.Item>

                    <Form.Item label="Note" name="note">
                        <Input.TextArea rows={3} placeholder="Optional" />
                    </Form.Item>

                    <Form.Item name="skipIfExists" valuePropName="checked" initialValue={true}>
                        <Switch /> <span style={{ marginLeft: 8 }}>Skip if already assigned</span>
                    </Form.Item>
                </Form>

                <div style={{ fontSize: 12, color: "#667085" }}>
                    * Benefit assignment dùng hiệu lực (start/end). Nếu endDate rỗng → benefit còn hiệu lực.
                </div>
            </Modal>
        </div>
    );
}