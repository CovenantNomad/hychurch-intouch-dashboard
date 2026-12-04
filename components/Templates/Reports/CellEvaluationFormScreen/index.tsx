import {useMemo, useRef, useState} from "react";
import {useQuery, useQueryClient} from "react-query";
import toast from "react-hot-toast";
import {FIND_CELL_LIMIT} from "../../../../constants/constant";
import {useFindCellListsQuery} from "../../../../graphql/generated";
import {getIntegratedCommunities} from "../../../../firebase/CMS/CommunityCMS";
import {getEvalutationActivation} from "../../../../firebase/EvaluationForm/evaluationFromSetting";
import {sortCommunityNames} from "../../../../utils/utils";
import BlockCardContainer from "../../../Atoms/Container/BlockCardContainer";
import BlockContainer from "../../../Atoms/Container/BlockContainer";
import Spinner from "../../../Atoms/Spinner";
import EvaluationCommunitySection from "../../../Organisms/Reports/EvaluationCommunitySection";
import EvaluationFormHeader from "../../../Organisms/Reports/EvaluationFormHeader";

type CellEvaluationFormScreenProps = {};

const CellEvaluationFormScreen = ({}: CellEvaluationFormScreenProps) => {
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const refreshing = useRef(false);
  const {isLoading: isSettingLoading, data: setting, refetch: refetchSetting} = useQuery(
    "getEvalutationActivation",
    getEvalutationActivation,
  );

  const {isLoading: isCommunityLoading, data: communities, refetch: refetchCommunities} = useQuery(
    ["getIntegratedCommunities"],
    () => getIntegratedCommunities(),
    {
      staleTime: 10 * 60 * 1000,
      cacheTime: 30 * 60 * 1000,
    },
  );

  const isLoading = isSettingLoading || isCommunityLoading;

  const onRefresh = async () => {
    if (refreshing.current) return;
    refreshing.current = true;
    setIsRefreshing(true);
    try {
      const latest = await refetchSetting({throwOnError: true});
      // The setting service reports failures as null rather than throwing.
      if (!latest.data) return;
      const submissionKey = ["getEvaluationSubmissionCheck", latest.data.seasonName];
      const requests = [
        refetchCommunities({throwOnError: true}),
        queryClient.refetchQueries(
          useFindCellListsQuery.getKey({limit: FIND_CELL_LIMIT}),
          {exact: true},
          {throwOnError: true},
        ),
      ];
      if (latest.data.isActive && latest.data.seasonName) {
        requests.push(queryClient.refetchQueries(submissionKey, {exact: true}, {throwOnError: true}));
      }
      // Wait for every request before allowing another refresh, including failures.
      const results = await Promise.allSettled(requests);
      if (results.some(result => result.status === "rejected")) {
        toast.error("일부 데이터를 새로고침하지 못했습니다. 다시 시도해 주세요.");
      }
    } catch {
      toast.error("셀평가서를 새로고침하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      refreshing.current = false;
      setIsRefreshing(false);
    }
  };

  const orderedCommunities = useMemo(() => {
    if (!communities) return [];
    return [...communities].sort(sortCommunityNames);
  }, [communities]);

  return (
    <>
      {isLoading ? (
        <div className="h-screen bg-white pt-8">
          <Spinner />
        </div>
      ) : (
        <>
          <BlockContainer firstBlock>
            <EvaluationFormHeader setting={setting} onRefresh={onRefresh} isRefreshing={isRefreshing} />
          </BlockContainer>
          <>
            {setting && setting.isActive && communities ? (
              <div className="grid grid-cols-1 gap-y-2 lg:grid-cols-5 lg:gap-x-2 ">
                {(orderedCommunities ?? []).map((c) => (
                  <BlockCardContainer key={c.id}>
                    <EvaluationCommunitySection
                      seasonName={setting.seasonName}
                      communityName={c.name}
                    />
                  </BlockCardContainer>
                ))}
              </div>
            ) : (
              <BlockContainer>
                <div className="text-center">지금은 셀편성기간이 아닙니다</div>
              </BlockContainer>
            )}
          </>
        </>
      )}
    </>
  );
};

export default CellEvaluationFormScreen;
