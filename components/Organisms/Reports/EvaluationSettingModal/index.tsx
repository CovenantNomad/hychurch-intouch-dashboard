import React, {Dispatch, Fragment, SetStateAction, useEffect, useRef, useState} from "react";
import {Dialog, Transition} from "@headlessui/react";
import {Controller, useForm} from "react-hook-form";
import {useMutation, useQueryClient} from "react-query";
import {onActivateEvaluationForm, onInActivateEvaluationForm, updateEvalutionFormSetting} from "../../../../firebase/EvaluationForm/evaluationFromSetting";
import {EvaluationSettingType, TEvaluationSettingForm} from "../../../../interface/EvaluationFormTypes";
import {isCompleteDateRange} from "../../../../utils/dateRange";
import EmptyStateSimple from "../../../Atoms/EmptyStates/EmptyStateSimple";
import DateRangePicker from "../../../Blocks/DateRangePicker";

type EvaluationSettingModalProps = {
  open: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
  setting: EvaluationSettingType | null | undefined;
};

const EvaluationSettingModal = ({open, setOpen, setting}: EvaluationSettingModalProps) => {
  const queryClient = useQueryClient();
  const today = new Date();
  const newSeasonName = today.getMonth() === 11 ? `${today.getFullYear() + 1}년 상반기` : today.getMonth() <= 2 ? `${today.getFullYear()}년 상반기` : `${today.getFullYear()}년 하반기`;
  const [expanded, setExpanded] = useState<keyof TEvaluationSettingForm | null>("entryPeriod");
  const [confirmEnd, setConfirmEnd] = useState(false);
  const initialized = useRef(false);
  const {handleSubmit, control, reset, watch, formState: {isSubmitting}} = useForm<TEvaluationSettingForm>({
    defaultValues: {entryPeriod: {}, viewingPeriod: {}},
  });

  useEffect(() => {
    if (!open) {
      initialized.current = false;
      return;
    }
    if (setting && !initialized.current) {
      reset({
        entryPeriod: {from: setting.entryPeriod?.from?.toDate(), to: setting.entryPeriod?.to?.toDate()},
        viewingPeriod: {from: setting.viewingPeriod?.from?.toDate(), to: setting.viewingPeriod?.to?.toDate()},
      });
      setExpanded("entryPeriod");
      setConfirmEnd(false);
      initialized.current = true;
    }
  }, [open, setting, reset]);

  const refreshSetting = () => queryClient.invalidateQueries({queryKey: ["getEvalutationActivation"]});
  const activeMutate = useMutation("onActivateEvalutionForm", onActivateEvaluationForm, {onSettled: refreshSetting});
  const inActiveMutate = useMutation("onInActivateEvalutionForm", onInActivateEvaluationForm, {onSettled: refreshSetting});
  const updateMutate = useMutation("updateEvalutionFormSetting", updateEvalutionFormSetting, {onSettled: refreshSetting});
  const busy = isSubmitting || activeMutate.isLoading || inActiveMutate.isLoading || updateMutate.isLoading;
  const complete = isCompleteDateRange(watch("entryPeriod")) && isCompleteDateRange(watch("viewingPeriod"));
  const close = () => {if (!busy) setOpen(false);};

  const onSubmitHandler = async (data: TEvaluationSettingForm) => {
    // The existing service returns null on failure and undefined on success.
    const result = await updateMutate.mutateAsync(data);
    if (result !== null) setOpen(false);
  };

  return (
    <Transition.Root show={open} as={Fragment}>
      <Dialog as="div" className="relative z-10" onClose={close}>
        <Transition.Child as={Fragment} enter="ease-out duration-300" enterFrom="opacity-0" enterTo="opacity-100" leave="ease-in duration-200" leaveFrom="opacity-100" leaveTo="opacity-0">
          <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" />
        </Transition.Child>
        <div className="fixed inset-0 z-10 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-3 sm:p-6">
            <Transition.Child as={Fragment} enter="ease-out duration-300" enterFrom="opacity-0 translate-y-4 sm:scale-95" enterTo="opacity-100 translate-y-0 sm:scale-100" leave="ease-in duration-200" leaveFrom="opacity-100 translate-y-0 sm:scale-100" leaveTo="opacity-0 translate-y-4 sm:scale-95">
              <Dialog.Panel className="relative w-full max-w-md transform overflow-hidden rounded-2xl bg-white text-left shadow-xl transition-all">
                {setting ? (
                  <>
                    <div className="flex items-center justify-between border-b border-gray-200 px-5 py-5 sm:px-6">
                      <div>
                        <Dialog.Title className="text-lg font-semibold text-gray-900">셀평가서 설정</Dialog.Title>
                        <p className="mt-1 text-xs text-gray-500">입력 및 열람 기간 관리</p>
                      </div>
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${setting.isActive ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"}`}>
                        {setting.isActive ? "● 활성화" : "비활성화"}
                      </span>
                    </div>
                    {setting.isActive ? (
                      <>
                        <form onSubmit={handleSubmit(onSubmitHandler)}>
                          <div className="px-3 py-5 sm:px-6">
                            <h3 className="mb-3 text-sm font-semibold text-gray-900">기간 설정</h3>
                            <div className="space-y-3">
                              {(["entryPeriod", "viewingPeriod"] as const).map(name => (
                                <Controller
                                  key={name}
                                  name={name}
                                  control={control}
                                  rules={{validate: value => isCompleteDateRange(value) || "시작일과 종료일을 올바르게 선택해 주세요."}}
                                  render={({field, fieldState}) => (
                                    <DateRangePicker
                                      ref={field.ref}
                                      label={name === "entryPeriod" ? "입력기간" : "열람기간"}
                                      value={field.value}
                                      onChange={field.onChange}
                                      onBlur={field.onBlur}
                                      open={expanded === name}
                                      onToggle={() => setExpanded(current => current === name ? null : name)}
                                      disabled={busy}
                                      error={fieldState.error?.message}
                                    />
                                  )}
                                />
                              ))}
                            </div>
                            <p className="mt-4 text-xs leading-5 text-gray-500">시작일과 종료일을 차례로 선택해 주세요.<br />입력기간과 열람기간은 각각 설정할 수 있습니다.</p>
                          </div>
                          <div className="flex gap-2 border-t border-gray-200 px-5 pt-5 sm:px-6">
                            <button type="button" disabled={busy} onClick={close} className="rounded-lg border border-gray-200 px-5 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">닫기</button>
                            <button type="submit" disabled={busy || !complete} className="flex-1 rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
                              {isSubmitting ? "저장 중…" : "설정 저장"}
                            </button>
                          </div>
                        </form>
                        <div className="px-5 pb-5 pt-4 sm:px-6">
                          {confirmEnd ? (
                            <div role="group" aria-label="셀평가서 종료 확인" className="rounded-lg bg-red-50 p-3">
                              <p className="text-xs leading-5 text-red-700">셀평가서를 종료하면 입력기간과 열람기간 설정이 초기화됩니다. 종료하시겠어요?</p>
                              <div className="mt-2 flex justify-end gap-4">
                                <button type="button" disabled={busy} onClick={() => setConfirmEnd(false)} className="py-2 text-xs text-gray-600">취소</button>
                                <button type="button" disabled={busy} onClick={async () => {
                                  const result = await inActiveMutate.mutateAsync();
                                  if (result !== null) setOpen(false);
                                }} className="py-2 text-xs font-semibold text-red-600 disabled:opacity-50">{inActiveMutate.isLoading ? "종료 중…" : "종료하기"}</button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-gray-500">평가를 마무리하시겠어요?</span>
                              <button type="button" disabled={busy} onClick={() => setConfirmEnd(true)} className="py-2 text-red-600 disabled:opacity-50">셀평가서 종료</button>
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="p-5">
                        <p className="text-center text-sm font-medium">{newSeasonName} 셀편성을 위한 셀평가를 시작하시겠습니까?</p>
                        <div className="mt-5 flex gap-2">
                          <button type="button" disabled={busy} onClick={close} className="rounded-lg border border-gray-200 px-5 py-3 text-sm">닫기</button>
                          <button type="button" disabled={busy} onClick={async () => {
                            const result = await activeMutate.mutateAsync(newSeasonName);
                            if (result !== null) {
                              reset({entryPeriod: {}, viewingPeriod: {}});
                              setExpanded("entryPeriod");
                            }
                          }} className="flex-1 rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white disabled:opacity-50">{activeMutate.isLoading ? "시작 중…" : "시작하기"}</button>
                        </div>
                      </div>
                    )}
                  </>
                ) : <div className="p-5"><EmptyStateSimple /></div>}
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition.Root>
  );
};

export default EvaluationSettingModal;
