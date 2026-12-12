'use client';

import { useState } from 'react';
import {
  HeadfiFormDacPurchaseRow,
  HeadfiFormMemoField,
  HeadfiFormPriceStatusRow,
  HeadfiFormPurchaseStatusRow,
  HeadfiFormTextInput,
} from './HeadfiFormSharedFields';
import { calculateReceiverDriveProfile } from '../driveProfile';
import {
  applySensitivityFromDb1,
  applySensitivityFromDb2,
  applySensitivityFromImpedance,
  type SensitivityBasis,
} from '../sensitivityUnit';
import type { HeadfiFormData } from '../types';
import { HEADFI_CONNECTOR_OPTIONS } from '../utils';
import type { HeadfiFormSectionProps } from './headfiFormTypes';
import { getHeadfiFormCategoryFlags, INPUT_BASE_CLASS } from './headfiFormUtils';

function applyDriveProfileIfReady(
  next: HeadfiFormData,
): Pick<HeadfiFormData, 'volume' | 'volume_type'> | null {
  const profile = calculateReceiverDriveProfile({
    impedance: next.impedance,
    dbV: next.db1,
    dbMw: next.db2,
    isPlanar: next.type2 === '평판형',
    isElectrostatic: next.type2 === '정전형',
  });
  if (!profile) return null;
  return { volume: profile.volume, volume_type: profile.volumeType };
}

type HeadfiFormWiredSectionProps = HeadfiFormSectionProps & {
  comboOptions: { id: string; label: string }[];
};

function MatchingComboField({
  comboOptions,
  pairingComboId,
  onChange,
}: {
  comboOptions: { id: string; label: string }[];
  pairingComboId: string;
  onChange: (value: string) => void;
}) {
  if (comboOptions.length === 0) {
    return (
      <p className="text-sm opacity-60">
        등록된 조합이 없습니다. 조합 메뉴에서 먼저 등록해 주세요.
      </p>
    );
  }
  return (
    <select
      className="select-apple h-[42px] w-full px-3 py-2"
      value={pairingComboId}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">선택 안 함</option>
      {comboOptions.map((combo) => (
        <option key={combo.id} value={combo.id}>
          {combo.label}
        </option>
      ))}
    </select>
  );
}

function RadioGroupField({
  label,
  name,
  options,
  value,
  onChange,
}: {
  label: string;
  name: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="col-span-2">
      <label className="mb-1 block text-sm font-semibold opacity-90">{label}</label>
      <div className="flex flex-wrap gap-x-5 gap-y-2 py-2">
        {options.map((option) => (
          <label key={option} className="flex cursor-pointer items-center gap-1.5 text-sm">
            <input type="radio" name={name} checked={value === option} onChange={() => onChange(option)} />
            {option}
          </label>
        ))}
      </div>
    </div>
  );
}

export function HeadfiFormWiredSection({
  formData,
  setFormData,
  comboOptions,
}: HeadfiFormWiredSectionProps) {
  const { cat, isHeadphone, isEarphoneType } = getHeadfiFormCategoryFlags(formData.category);
  const [sensitivityBasis, setSensitivityBasis] = useState<SensitivityBasis>('db1');

  const renderImpedanceFields = (impedanceClass: string) => (
    <>
      <div className={impedanceClass}>
        <HeadfiFormTextInput
          label="임피던스 (Ω)"
          field="impedance"
          type="number"
          formData={formData}
          setFormData={setFormData}
          onValueChange={(value) => {
            setFormData((prev) => {
              const next = {
                ...prev,
                ...applySensitivityFromImpedance(prev, value, sensitivityBasis),
              };
              if (!isHeadphone) return next;
              const drive = applyDriveProfileIfReady(next);
              return drive ? { ...next, ...drive } : next;
            });
          }}
        />
      </div>
      <div className="grid grid-cols-2 gap-x-6 sm:contents">
        <HeadfiFormTextInput
          label="db SPL/V"
          field="db1"
          type="number"
          formData={formData}
          setFormData={setFormData}
          onValueChange={(value) => {
            setSensitivityBasis('db1');
            setFormData((prev) => {
              const next = {
                ...prev,
                ...applySensitivityFromDb1(prev, value),
              };
              if (!isHeadphone) return next;
              const drive = applyDriveProfileIfReady(next);
              return drive ? { ...next, ...drive } : next;
            });
          }}
        />
        <HeadfiFormTextInput
          label="db/mW"
          field="db2"
          type="number"
          formData={formData}
          setFormData={setFormData}
          onValueChange={(value) => {
            setSensitivityBasis('db2');
            setFormData((prev) => {
              const next = {
                ...prev,
                ...applySensitivityFromDb2(prev, value),
              };
              if (!isHeadphone) return next;
              const drive = applyDriveProfileIfReady(next);
              return drive ? { ...next, ...drive } : next;
            });
          }}
        />
      </div>
    </>
  );

  if (isHeadphone) {
    return (
      <>
        <RadioGroupField
          label="타입1"
          name="headfi-type1"
          options={['오픈형', '밀폐형']}
          value={formData.type1}
          onChange={(value) => setFormData({ ...formData, type1: value })}
        />
        <RadioGroupField
          label="타입2"
          name="headfi-type2"
          options={['다이내믹', '평판형', '정전형', '기타']}
          value={formData.type2}
          onChange={(value) => {
            setFormData((prev) => {
              const next = { ...prev, type2: value };
              const drive = applyDriveProfileIfReady(next);
              return drive ? { ...next, ...drive } : next;
            });
          }}
        />
        <div className="col-span-2 flex flex-col gap-4 sm:grid sm:grid-cols-4 sm:gap-x-6">
          {renderImpedanceFields('')}
          <div>
            <label className="mb-1 block text-sm font-semibold opacity-90">연결 단자</label>
            <select
              className="select-apple h-[42px] w-full px-3 py-2"
              value={formData.connector}
              onChange={(e) => setFormData({ ...formData, connector: e.target.value })}
            >
              <option value="">비워두기</option>
              {HEADFI_CONNECTOR_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="col-span-2 grid grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <label className="block text-sm font-semibold mb-1 opacity-90">볼륨 구동력</label>
            <select className="select-apple px-3 py-2 w-full h-[42px]" value={formData.volume} onChange={(e) => setFormData({ ...formData, volume: e.target.value })}>
              <option value="">선택</option>
              <option value="S">S</option>
              <option value="A">A</option>
              <option value="B">B</option>
              <option value="C">C</option>
              <option value="D">D</option>
              <option value="전용">전용</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1 opacity-90">구동 타입</label>
            <select className="select-apple px-3 py-2 w-full h-[42px]" value={formData.volume_type} onChange={(e) => setFormData({ ...formData, volume_type: e.target.value })}>
              <option value="">선택</option>
              <option value="전압형">전압형</option>
              <option value="전류형">전류형</option>
              <option value="혼합형">혼합형</option>
              <option value="전용 앰프">전용 앰프</option>
            </select>
          </div>
        </div>
        <div className="col-span-2 grid grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <label className="block text-sm font-semibold mb-1 opacity-90">매칭 조합</label>
            <MatchingComboField
              comboOptions={comboOptions}
              pairingComboId={formData.pairing_combo_id}
              onChange={(value) => setFormData({ ...formData, pairing_combo_id: value })}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1 opacity-90">Gain</label>
            <input
              type="text"
              className={INPUT_BASE_CLASS}
              placeholder="예: Low, High"
              value={formData.gain}
              onChange={(e) => setFormData({ ...formData, gain: e.target.value })}
            />
          </div>
        </div>
        <div className="col-span-2 border-t pt-4 mt-2" style={{ borderColor: 'var(--border)' }}>
          <HeadfiFormDacPurchaseRow formData={formData} setFormData={setFormData} />
        </div>
        <div className="col-span-2">
          <HeadfiFormTextInput label="기타" field="etc" formData={formData} setFormData={setFormData} />
        </div>
        <HeadfiFormMemoField formData={formData} setFormData={setFormData} />
      </>
    );
  }

  return (
    <>
      <div>
        <label className="block text-sm font-semibold mb-1 opacity-90">타입1</label>
        <select className="select-apple px-3 py-2 w-full h-[42px]" value={formData.type1} onChange={(e) => setFormData({ ...formData, type1: e.target.value })}>
          <option value="">선택</option>
          {isEarphoneType ? (
            <>
              <option value="오픈형">오픈형</option>
              <option value="세미 오픈">세미 오픈</option>
              <option value="커널형">커널형</option>
            </>
          ) : (
            <>
              <option value="오픈형">오픈형</option>
              <option value="밀폐형">밀폐형</option>
            </>
          )}
        </select>
      </div>
      <div>
        <label className="block text-sm font-semibold mb-1 opacity-90">타입2</label>
        <select className="select-apple px-3 py-2 w-full h-[42px]" value={formData.type2} onChange={(e) => setFormData({ ...formData, type2: e.target.value })}>
          <option value="">선택</option>
          {cat === '이어폰' ? (
            <>
              <option value="Over-ear">Over-ear</option>
              <option value="Under-ear">Under-ear</option>
            </>
          ) : (
            <>
              <option value="다이내믹">다이내믹</option>
              <option value="평판형">평판형</option>
              <option value="정전형">정전형</option>
              <option value="기타">기타</option>
            </>
          )}
        </select>
      </div>
      <div className="col-span-2 flex flex-col gap-4 sm:grid sm:grid-cols-4 sm:gap-x-6">
        {renderImpedanceFields('sm:col-span-2')}
      </div>
      <div className="col-span-2">
        <label className="mb-1 block text-sm font-semibold opacity-90">연결 단자</label>
        <select
          className="select-apple h-[42px] w-full px-3 py-2"
          value={formData.connector}
          onChange={(e) => setFormData({ ...formData, connector: e.target.value })}
        >
          <option value="">비워두기</option>
          {HEADFI_CONNECTOR_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>
      <div className="col-span-2 grid grid-cols-2 gap-x-6 gap-y-4">
        <div>
          <label className="block text-sm font-semibold mb-1 opacity-90">매칭 조합</label>
          <MatchingComboField
            comboOptions={comboOptions}
            pairingComboId={formData.pairing_combo_id}
            onChange={(value) => setFormData({ ...formData, pairing_combo_id: value })}
          />
        </div>
        <div>
          <label className="block text-sm font-semibold mb-1 opacity-90">Gain</label>
          <input
            type="text"
            className={INPUT_BASE_CLASS}
            placeholder="예: Low, High"
            value={formData.gain}
            onChange={(e) => setFormData({ ...formData, gain: e.target.value })}
          />
        </div>
      </div>
      <div>
        <label className="block text-sm font-semibold mb-1 opacity-90">유닛</label>
        <input
          type="text"
          className={INPUT_BASE_CLASS}
          value={formData.unit}
          onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
          placeholder="유닛 (예: 1DD, 2BA+1DD)"
        />
      </div>
      <HeadfiFormTextInput label="기타" field="etc" formData={formData} setFormData={setFormData} />
      <HeadfiFormPurchaseStatusRow formData={formData} setFormData={setFormData} />
      <HeadfiFormPriceStatusRow formData={formData} setFormData={setFormData} />
      <HeadfiFormMemoField formData={formData} setFormData={setFormData} />
    </>
  );
}
