import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button, Card, DatePicker, Form, Input, Select, Space, Tabs, message } from "antd";
import dayjs from "dayjs";
import http from "../../api/http";

const STATUS_OPTIONS = [
    { value: "ACTIVE", label: "ACTIVE" },
    { value: "INACTIVE", label: "INACTIVE" },
];

const GENDER_OPTIONS = [
    { value: "MALE", label: "MALE" },
    { value: "FEMALE", label: "FEMALE" },
    { value: "OTHER", label: "OTHER" },
];

const MARITAL_OPTIONS = [
    { value: "SINGLE", label: "SINGLE" },
    { value: "MARRIED", label: "MARRIED" },
    { value: "DIVORCED", label: "DIVORCED" },
];

const EMPLOYMENT_TYPE_OPTIONS = [
    { value: "OFFICIAL", label: "OFFICIAL" },
    { value: "PROBATION", label: "PROBATION" },
    { value: "INTERN", label: "INTERN" },
    { value: "PART_TIME", label: "PART_TIME" },
    { value: "CONTRACTOR", label: "CONTRACTOR" },
];

const CONTRACT_TYPE_OPTIONS = [
    { value: "DEFINITE_TERM", label: "DEFINITE_TERM" },
    { value: "INDEFINITE_TERM", label: "INDEFINITE_TERM" },
    { value: "PROBATION", label: "PROBATION" },
    { value: "SERVICE_CONTRACT", label: "SERVICE_CONTRACT" },
];

const LABOR_STATUS_OPTIONS = [
    { value: "ACTIVE", label: "ACTIVE" },
    { value: "PROBATION", label: "PROBATION" },
    { value: "ON_LEAVE", label: "ON_LEAVE" },
    { value: "RESIGNED", label: "RESIGNED" },
    { value: "TERMINATED", label: "TERMINATED" },
];

export default function EmployeeDetail() {
    const { id } = useParams();
    const nav = useNavigate();
    const [form] = Form.useForm();

    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const [departments, setDepartments] = useState([]);
    const [jobTitles, setJobTitles] = useState([]);
    const [employees, setEmployees] = useState([]);

    const deptOptions = useMemo(
        () => (departments || []).map((d) => ({ value: d.id, label: `${d.code || d.id} - ${d.name}` })),
        [departments]
    );

    const titleOptions = useMemo(
        () => (jobTitles || []).map((t) => ({ value: t.id, label: `${t.code || t.id} - ${t.name}` })),
        [jobTitles]
    );

    const managerOptions = useMemo(() => {
        const currentId = Number(id);
        return (employees || [])
            .filter((e) => e?.id !== currentId)
            .map((e) => ({
                value: e.id,
                label: `${e.employeeCode || e.id} - ${e.fullName}`,
            }));
    }, [employees, id]);

    const load = async () => {
        setLoading(true);
        try {
            const [emp, dept, title, empList] = await Promise.all([
                http.get(`/api/org/employees/${id}`),
                http.get(`/api/org/departments`),
                http.get(`/api/org/job-titles`),
                http.get(`/api/org/employees`),
            ]);

            setDepartments(dept.data || []);
            setJobTitles(title.data || []);
            setEmployees(empList.data || []);

            const e = emp.data;
            form.setFieldsValue({
                employeeCode: e.employeeCode,
                fullName: e.fullName,
                email: e.email,
                status: e.status,
                joinDate: e.joinDate ? dayjs(e.joinDate) : null,

                departmentId: e.department?.id || null,
                jobTitleId: e.jobTitle?.id || null,
                managerId: e.manager?.id || null,

                dob: e.dob ? dayjs(e.dob) : null,
                gender: e.gender || null,
                nationalId: e.nationalId || null,
                address: e.address || null,
                maritalStatus: e.maritalStatus || null,
                bankName: e.bankName || null,
                bankAccount: e.bankAccount || null,
                emergencyContactName: e.emergencyContactName || null,
                emergencyContactPhone: e.emergencyContactPhone || null,

                employmentType: e.employmentType || null,
                contractType: e.contractType || null,
                contractNo: e.contractNo || null,
                contractStartDate: e.contractStartDate ? dayjs(e.contractStartDate) : null,
                contractEndDate: e.contractEndDate ? dayjs(e.contractEndDate) : null,
                contractSignedDate: e.contractSignedDate ? dayjs(e.contractSignedDate) : null,
                officialDate: e.officialDate ? dayjs(e.officialDate) : null,
                laborStatus: e.laborStatus || null,
                workLocation: e.workLocation || null,
                taxCode: e.taxCode || null,
                socialInsuranceNo: e.socialInsuranceNo || null,
            });
        } catch (e) {
            message.error(e?.response?.data?.message || "Load employee failed");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line
    }, [id]);

    const onSave = async () => {
        try {
            const v = await form.validateFields();
            setSaving(true);

            await http.put(`/api/org/employees/${id}`, {
                employeeCode: v.employeeCode?.trim()?.toUpperCase() || null,
                fullName: v.fullName?.trim() || null,
                email: v.email ? v.email.trim().toLowerCase() : null,
                status: v.status || null,
                joinDate: v.joinDate ? v.joinDate.format("YYYY-MM-DD") : null,

                department: v.departmentId ? { id: v.departmentId } : null,
                jobTitle: v.jobTitleId ? { id: v.jobTitleId } : null,
                manager: v.managerId ? { id: v.managerId } : null,

                dob: v.dob ? v.dob.format("YYYY-MM-DD") : null,
                gender: v.gender || null,
                nationalId: v.nationalId || null,
                address: v.address || null,
                maritalStatus: v.maritalStatus || null,
                bankName: v.bankName || null,
                bankAccount: v.bankAccount || null,
                emergencyContactName: v.emergencyContactName || null,
                emergencyContactPhone: v.emergencyContactPhone || null,

                employmentType: v.employmentType || null,
                contractType: v.contractType || null,
                contractNo: v.contractNo || null,
                contractStartDate: v.contractStartDate ? v.contractStartDate.format("YYYY-MM-DD") : null,
                contractEndDate: v.contractEndDate ? v.contractEndDate.format("YYYY-MM-DD") : null,
                contractSignedDate: v.contractSignedDate ? v.contractSignedDate.format("YYYY-MM-DD") : null,
                officialDate: v.officialDate ? v.officialDate.format("YYYY-MM-DD") : null,
                laborStatus: v.laborStatus || null,
                workLocation: v.workLocation || null,
                taxCode: v.taxCode || null,
                socialInsuranceNo: v.socialInsuranceNo || null,
            });

            message.success("Saved");
            load();
        } catch (e) {
            if (e?.errorFields) return;
            message.error(e?.response?.data?.message || "Save failed");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div style={{ maxWidth: 980 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div style={{ fontWeight: 900, fontSize: 18 }}>Employee Detail</div>
                <Space>
                    <Button onClick={() => nav(-1)}>Back</Button>
                    <Button type="primary" onClick={onSave} loading={saving}>
                        Save
                    </Button>
                </Space>
            </div>

            <Card loading={loading} style={{ borderRadius: 16 }}>
                <Form form={form} layout="vertical">
                    <Tabs
                        items={[
                            {
                                key: "profile",
                                label: "Profile",
                                children: (
                                    <div style={grid2}>
                                        <Form.Item label="Employee Code" name="employeeCode" rules={[{ required: true }]}>
                                            <Input placeholder="EMP0001" />
                                        </Form.Item>

                                        <Form.Item label="Full Name" name="fullName" rules={[{ required: true }]}>
                                            <Input placeholder="Tran Minh Duc" />
                                        </Form.Item>

                                        <Form.Item label="Email" name="email">
                                            <Input placeholder="name@company.com" />
                                        </Form.Item>

                                        <Form.Item label="Status" name="status" initialValue="ACTIVE">
                                            <Select options={STATUS_OPTIONS} />
                                        </Form.Item>

                                        <Form.Item label="Date of birth" name="dob">
                                            <DatePicker style={{ width: "100%" }} />
                                        </Form.Item>

                                        <Form.Item label="Gender" name="gender">
                                            <Select allowClear options={GENDER_OPTIONS} />
                                        </Form.Item>

                                        <Form.Item label="National ID" name="nationalId">
                                            <Input placeholder="CCCD/Passport" />
                                        </Form.Item>

                                        <Form.Item label="Address" name="address">
                                            <Input placeholder="..." />
                                        </Form.Item>

                                        <Form.Item label="Marital status" name="maritalStatus">
                                            <Select allowClear options={MARITAL_OPTIONS} />
                                        </Form.Item>

                                        <Form.Item label="Emergency contact name" name="emergencyContactName">
                                            <Input />
                                        </Form.Item>

                                        <Form.Item label="Emergency contact phone" name="emergencyContactPhone">
                                            <Input />
                                        </Form.Item>

                                        <Form.Item label="Bank name" name="bankName">
                                            <Input />
                                        </Form.Item>

                                        <Form.Item label="Bank account" name="bankAccount">
                                            <Input />
                                        </Form.Item>
                                    </div>
                                ),
                            },
                            {
                                key: "job",
                                label: "Job",
                                children: (
                                    <div style={grid2}>
                                        <Form.Item label="Join date" name="joinDate">
                                            <DatePicker style={{ width: "100%" }} />
                                        </Form.Item>

                                        <Form.Item label="Department" name="departmentId">
                                            <Select allowClear options={deptOptions} placeholder="Select department" />
                                        </Form.Item>

                                        <Form.Item label="Job title" name="jobTitleId">
                                            <Select allowClear options={titleOptions} placeholder="Select job title" />
                                        </Form.Item>

                                        <Form.Item label="Manager" name="managerId">
                                            <Select
                                                allowClear
                                                showSearch
                                                options={managerOptions}
                                                placeholder="Select manager"
                                                optionFilterProp="label"
                                            />
                                        </Form.Item>
                                    </div>
                                ),
                            },
                            {
                                key: "employment",
                                label: "Employment / Contract",
                                children: (
                                    <div style={grid2}>
                                        <Form.Item label="Employment Type" name="employmentType">
                                            <Select allowClear options={EMPLOYMENT_TYPE_OPTIONS} />
                                        </Form.Item>

                                        <Form.Item label="Labor Status" name="laborStatus">
                                            <Select allowClear options={LABOR_STATUS_OPTIONS} />
                                        </Form.Item>

                                        <Form.Item label="Contract No" name="contractNo">
                                            <Input placeholder="HDLD-2026-001" />
                                        </Form.Item>

                                        <Form.Item label="Contract Type" name="contractType">
                                            <Select allowClear options={CONTRACT_TYPE_OPTIONS} />
                                        </Form.Item>

                                        <Form.Item label="Contract Signed Date" name="contractSignedDate">
                                            <DatePicker style={{ width: "100%" }} />
                                        </Form.Item>

                                        <Form.Item label="Contract Start Date" name="contractStartDate">
                                            <DatePicker style={{ width: "100%" }} />
                                        </Form.Item>

                                        <Form.Item label="Contract End Date" name="contractEndDate">
                                            <DatePicker style={{ width: "100%" }} />
                                        </Form.Item>

                                        <Form.Item label="Official Date" name="officialDate">
                                            <DatePicker style={{ width: "100%" }} />
                                        </Form.Item>

                                        <Form.Item label="Work Location" name="workLocation">
                                            <Input placeholder="Ha Noi / HCM / Remote..." />
                                        </Form.Item>

                                        <Form.Item label="Tax Code" name="taxCode">
                                            <Input />
                                        </Form.Item>

                                        <Form.Item label="Social Insurance No" name="socialInsuranceNo">
                                            <Input />
                                        </Form.Item>
                                    </div>
                                ),
                            },
                        ]}
                    />
                </Form>
            </Card>
        </div>
    );
}

const grid2 = {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 12,
};