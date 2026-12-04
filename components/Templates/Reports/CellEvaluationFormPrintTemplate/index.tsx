import React, { forwardRef } from 'react';
import EvaluationFormPrintCard from '../../../Organisms/Reports/EvaluationFormPrintCard';
import { IndividualEvaluationDataType } from '../../../../interface/EvaluationFormTypes';

type CellEvaluationFormPrintTemplateProps = {
  cellName: string;
  memberList: IndividualEvaluationDataType[]
  summaryMembers?: IndividualEvaluationDataType[]
}

const CellEvaluationFormPrintTemplate = forwardRef<HTMLDivElement, CellEvaluationFormPrintTemplateProps>((props, ref) => {
  const { cellName, memberList, summaryMembers = memberList } = props
  const keepMembers = summaryMembers.filter(member => member.isKeep === true);
  const newMembers = summaryMembers.filter(member => member.isNew === true);
  const sortedMembers = [...memberList].sort((a, b) => {
    const rankA = a.meeting.replace('등급', '');
    const rankB = b.meeting.replace('등급', '');
    if (rankA !== rankB) return parseInt(rankA) - parseInt(rankB);
    return a.userName.localeCompare(b.userName);
  });

  return (
    <div ref={ref} className='m-0 p-0'>
      <div className='px-4'>
        <table className='w-full'>
          <thead>
            <tr style={{ height: '12px' }}> {/* 공백 행 추가 */}
              <td colSpan={4}></td>
            </tr>
            <tr className='flex'>
              <th scope="col" className='w-1/4 text-right px-1'>
                <span className='inline-block w-full px-4 py-1 border'>셀이름: {cellName}</span>
              </th>
              <th scope="col"></th>
              <th scope="col"></th>
              <th scope="col"></th>
            </tr>
            <tr style={{ height: '10px' }}> {/* 공백 행 추가 */}
              <td colSpan={4}></td>
            </tr>
          </thead>
          <tbody>
            <tr data-evaluation-member-summary style={{pageBreakInside: 'avoid'}}>
              <td colSpan={4} className='px-1 pb-3'>
                <div className='border border-gray-200 text-sm'>
                  {[{label: '킵셀원', members: keepMembers}, {label: '새가족', members: newMembers}].map(({label, members}, index) => (
                    <div key={label} className={`flex ${index > 0 ? 'border-t border-gray-200' : ''}`}>
                      <div className='flex w-32 shrink-0 items-center gap-2 border-r border-gray-200 bg-gray-50 px-4 py-3'>
                        <span className='font-semibold'>{label}</span>
                        <span className='whitespace-nowrap text-xs text-gray-600'>{members.length}명</span>
                      </div>
                      <div className='flex flex-wrap items-center gap-2 px-4 py-2'>
                        {members.length > 0 ? members.map(member => (
                          <span key={member.userId} className='whitespace-nowrap rounded border border-gray-200 bg-gray-50 px-3 py-1'>
                            {member.userName}
                          </span>
                        )) : <span className='text-xs text-gray-500'>해당 셀원이 없습니다.</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </td>
            </tr>
            {sortedMembers
              .map((member, index) => (
                // 행을 4개의 셀로 분할
                index % 4 === 0 && (
                  <tr key={member.userId} className='flex'>
                    {sortedMembers.slice(index, index + 4).map((item) => (
                      <td key={item.userId} scope="col" className='w-1/4 align-top px-1 py-1' style={{ pageBreakInside: 'avoid' }}>
                        <EvaluationFormPrintCard member={item} />
                      </td>
                    ))}
                  </tr>
                )
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
})

CellEvaluationFormPrintTemplate.displayName = "CellEvaluationForm";


export default CellEvaluationFormPrintTemplate;
