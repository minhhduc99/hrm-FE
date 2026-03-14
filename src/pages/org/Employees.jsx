import React, { useEffect, useMemo, useState } from "react";
import {
    Button,
    Card,
    Table,
    Tag,
    Modal,
    Select,
    message,
    Space,
    Form,
    Input,
    Popconfirm,
} from "antd";
import {
    EyeOutlined,
    EditOutlined,
    StopOutlined,
    CheckCircleOutlined,
    DeleteOutlined
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import http from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

const ROLE_OPTIONS = [
    { value: "EMPLOYEE", label: "EMPLOYEE" },
    { value: "MANAGER", label: "MANAGER" },
    { value: "HR", label: "HR" },
    { value: "ADMIN", label: "ADMIN" },
];

const STATUS_OPTIONS = [
    { value: "ACTIVE", label: "ACTIVE" },
    { value: "INACTIVE", label: "INACTIVE" },
];

const roleTag = (role) => {
    const r = (role || "EMPLOYEE").toUpperCase().replace("ROLE_", "");
    if (r === "ADMIN") return <Tag color="red">ADMIN</Tag>;
    if (r === "HR") return <Tag color="blue">HR</Tag>;
    if (r === "MANAGER") return <Tag color="gold">MANAGER</Tag>;
    return <Tag color="green">EMPLOYEE</Tag>;
};

const statusTag = (s) => {
    const v = (s || "ACTIVE").toUpperCase();
    if (v === "INACTIVE") return <Tag>INACTIVE</Tag>;
    return <Tag color="green">ACTIVE</Tag>;
};

export default function Employees() {
    const { user } = useAuth();
    const nav = useNavigate();
    const role = (user?.role || "USER").toUpperCase().replace("ROLE_", "");
    const canEdit = role === "ADMIN" || role === "HR";

    const [rows, setRows] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [jobTitles, setJobTitles] = useState([]);
    const [loading, setLoading] = useState(false);

    const [openEdit, setOpenEdit] = useState(false);
    const [selectedEmp, setSelectedEmp] = useState(null);
    const [saving, setSaving] = useState(false);
    const [form] = Form.useForm();

    const loadEmployees = async () => {
        setLoading(true);
        try {
            const res = await http.get("/api/org/employees");
            setRows(res.data || []);
        } catch (e) {
            message.error(e?.response?.data?.message || "Load employees failed");
        } finally {
            setLoading(false);
        }
    };

    const loadMasterData = async () => {
        try {
            const [deptRes, titleRes] = await Promise.all([
                http.get("/api/org/departments"),
                http.get("/api/org/job-titles"),
            ]);
            setDepartments(deptRes.data || []);
            setJobTitles(titleRes.data || []);
        } catch (e) {
            message.error(e?.response?.data?.message || "Load master data failed");
        }
    };

    useEffect(() => {
        loadEmployees();
        loadMasterData();
    }, []);

    const deptOptions = useMemo(
        () =>
            (departments || []).map((d) => ({
                value: d.id,
                label: `${d.code || d.id} - ${d.name}`,
            })),
        [departments]
    );

    const titleOptions = useMemo(
        () =>
            (jobTitles || []).map((t) => ({
                value: t.id,
                label: `${t.code || t.id} - ${t.name}`,
            })),
        [jobTitles]
    );

    const openEditEmployee = (emp) => {
        setSelectedEmp(emp);

        form.setFieldsValue({
            employeeCode: emp?.employeeCode || "",
            fullName: emp?.fullName || "",
            email: emp?.email || "",
            status: (emp?.status || "ACTIVE").toUpperCase(),
            departmentId: emp?.department?.id ?? null,
            jobTitleId: emp?.jobTitle?.id ?? null,
            role: (emp?.userRole || "EMPLOYEE").toUpperCase().replace("ROLE_", ""),
        });

        setOpenEdit(true);
    };

    const closeModal = () => {
        setOpenEdit(false);
        setSelectedEmp(null);
        form.resetFields();
    };

    const submitEdit = async () => {
        if (!selectedEmp?.id) return;

        try {
            const v = await form.validateFields();
            setSaving(true);

            if (v.role === "MANAGER" && !v.departmentId) {
                message.error("Employee phải thuộc Department trước khi set role MANAGER.");
                return;
            }

            await http.patch(`/api/org/employees/${selectedEmp.id}`, {
                employeeCode: v.employeeCode || null,
                fullName: v.fullName || null,
                email: v.email || null,
                status: v.status || null,
                departmentId: v.departmentId || null,
                jobTitleId: v.jobTitleId || null,
            });

            await http.patch(`/api/org/employees/${selectedEmp.id}/role`, {
                role: v.role,
            });

            message.success("Updated successfully");
            closeModal();
            await loadEmployees();
        } catch (e) {
            if (e?.errorFields) return;
            message.error(e?.response?.data?.message || "Update failed");
        } finally {
            setSaving(false);
        }
    };

    const toggleStatus = async (emp) => {
        if (!emp?.id) return;
        const next = (emp.status || "ACTIVE").toUpperCase() === "ACTIVE" ? "INACTIVE" : "ACTIVE";

        try {
            setLoading(true);
            await http.patch(`/api/org/employees/${emp.id}`, { status: next });
            message.success(`Set ${next}`);
            await loadEmployees();
        } catch (e) {
            message.error(e?.response?.data?.message || "Update status failed");
        } finally {
            setLoading(false);
        }
    };

    const deleteUser = async (emp) => {
        if (!emp?.id) return;
        try {
            setLoading(true);
            await http.delete(`/api/org/employees/${emp.id}/user`);
            message.success("Deleted user (AppUser). Employee kept.");
            await loadEmployees();
        } catch (e) {
            message.error(e?.response?.data?.message || "Delete user failed");
        } finally {
            setLoading(false);
        }
    };

    const columns = useMemo(() => {
        const cols = [
            { title: "Code", dataIndex: "employeeCode", width: 130, render: (v) => v || "-" },
            { title: "Full name", dataIndex: "fullName", width: 220 },
            { title: "Email", dataIndex: "email", width: 220, render: (v) => v || "-" },
            {
                title: "Department",
                width: 200,
                render: (_, r) => r?.department?.name || "-",
            },
            {
                title: "Job Title",
                width: 200,
                render: (_, r) => r?.jobTitle?.name || "-",
            },
            {
                title: "Status",
                dataIndex: "status",
                width: 120,
                render: (v) => statusTag(v),
            },
            {
                title: "Role",
                dataIndex: "userRole",
                width: 140,
                render: (v) => roleTag(v),
            },
        ];

        cols.push({
            title: "Actions",
            width: canEdit ? 180 : 60,
            fixed: "right",
            render: (_, r) => (
                <Space>
                    <Button
                        size="small"
                        icon={<EyeOutlined />}
                        title="Detail"
                        onClick={() => nav(`/org/employees/${r.id}`)}
                    />

                    {canEdit && (
                        <>
                            <Button
                                size="small"
                                icon={<EditOutlined />}
                                title="Edit"
                                onClick={() => openEditEmployee(r)}
                            />

                            <Button
                                size="small"
                                icon={(r?.status || "ACTIVE").toUpperCase() === "ACTIVE" ? <StopOutlined /> : <CheckCircleOutlined />}
                                title={(r?.status || "ACTIVE").toUpperCase() === "ACTIVE" ? "Set Inactive" : "Set Active"}
                                onClick={() => toggleStatus(r)}
                            />

                            <Popconfirm
                                title="Delete user login?"
                                description="This will delete AppUser linked to this employee. Employee record will be kept."
                                okText="Delete"
                                okButtonProps={{ danger: true }}
                                onConfirm={() => deleteUser(r)}
                            >
                                <Button
                                    size="small"
                                    danger
                                    icon={<DeleteOutlined />}
                                    title="Delete user"
                                />
                            </Popconfirm>
                        </>
                    )}
                </Space>
            ),
        });

        return cols;
    }, [canEdit, nav]);

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <Card
                title="Employees"
                extra={
                    <Space>
                        <Button onClick={loadEmployees} loading={loading}>
                            Refresh
                        </Button>
                    </Space>
                }
            >
                <Table
                    rowKey="id"
                    loading={loading}
                    dataSource={rows}
                    columns={columns}
                    pagination={{ pageSize: 10 }}
                    scroll={{ x: 1500 }}
                />
            </Card>

            <Modal
                title={`Edit employee: ${selectedEmp?.fullName || ""}`}
                open={openEdit}
                onCancel={closeModal}
                onOk={submitEdit}
                okText="Save"
                confirmLoading={saving}
                destroyOnClose
                width={720}
            >
                <Form form={form} layout="vertical">
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                        <Form.Item label="Employee Code" name="employeeCode">
                            <Input placeholder="EMP0001" />
                        </Form.Item>

                        <Form.Item label="Status" name="status" rules={[{ required: true }]}>
                            <Select options={STATUS_OPTIONS} />
                        </Form.Item>

                        <Form.Item label="Full name" name="fullName" rules={[{ required: true }]}>
                            <Input />
                        </Form.Item>

                        <Form.Item label="Email" name="email">
                            <Input />
                        </Form.Item>

                        <Form.Item label="Department" name="departmentId">
                            <Select allowClear options={deptOptions} placeholder="Select department" />
                        </Form.Item>

                        <Form.Item label="Job title" name="jobTitleId">
                            <Select allowClear options={titleOptions} placeholder="Select job title" />
                        </Form.Item>

                        <Form.Item label="Role" name="role" rules={[{ required: true }]}>
                            <Select options={ROLE_OPTIONS} />
                        </Form.Item>
                    </div>
                </Form>
            </Modal>
        </div>
    );
}