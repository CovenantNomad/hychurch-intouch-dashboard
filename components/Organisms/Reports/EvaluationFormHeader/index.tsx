import { ArrowPathIcon, Cog6ToothIcon } from '@heroicons/react/24/outline';
import React, { useState } from 'react';
import Link from 'next/link';
import EvaluationSettingModal from '../EvaluationSettingModal';
import { EvaluationSettingType } from '../../../../interface/EvaluationFormTypes';

type EvaluationFormHeaderProps = {
  setting: EvaluationSettingType | null | undefined
  onRefresh: () => void
  isRefreshing: boolean
}

const EvaluationFormHeader = ({ setting, onRefresh, isRefreshing }: EvaluationFormHeaderProps) => {
  const [ isOpen, setIsOpen ] = useState(false)

  return (
    <div className='relative h-10 flex justify-center items-center'>
      <h3 className='text-xl font-bold'>셀평가서</h3>
      <div className='absolute right-0 flex items-center gap-2'>
        <Link href='/reports/evaluation/roster'><a className='rounded-md border border-gray-300 bg-white px-3 py-2 text-sm hover:bg-gray-50'>명단</a></Link>
        <button
          type='button'
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label={isRefreshing ? '셀평가서 새로고침 중' : '셀평가서 새로고침'}
          title='새로고침'
          aria-busy={isRefreshing}
          className='rounded-md p-2 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600'
        >
          <ArrowPathIcon className={`h-5 w-5 text-gray-800 ${isRefreshing ? 'motion-safe:animate-spin' : ''}`} aria-hidden='true' />
        </button>
        <button
          type='button'
          aria-label='셀평가서 설정'
          className='rounded-md p-2 hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600'
          onClick={() => setIsOpen(true)}
        >
          <Cog6ToothIcon className='h-6 w-6 text-gray-800'/>
        </button>
      </div>
      <EvaluationSettingModal 
        open={isOpen}
        setOpen={setIsOpen}
        setting={setting}
      />
    </div>
  );
};

export default EvaluationFormHeader;
