import { supabase } from "@/integrations/supabase/client";
import type { ShopAction, ShopState } from "./shop";
type ShopRpc = (name:"study_galaxy_shop", args:{_expected_account:string;_action:string;_item?:string;_slot?:number;_target?:number;_revision?:number}) => PromiseLike<{data:unknown;error:{message:string;code?:string}|null}>;
export async function galaxyShop(account:string, action:ShopAction={action:"read"}):Promise<ShopState> {
  const rpc=supabase.rpc as unknown as ShopRpc;
  const {data,error}=await rpc.call(supabase,"study_galaxy_shop",{_expected_account:account,_action:action.action,_item:action.item,_slot:action.slot,_target:action.target,_revision:action.revision});
  if(error) throw new Error(error.code==="PGRST202"?"galaxy_shop_not_deployed":error.message);
  const state=data as ShopState;
  if(!state||!Number.isSafeInteger(state.balance)||!Number.isSafeInteger(state.revision)||!state.decor||!state.upgrades) throw new Error("galaxy_shop_invalid");
  return state;
}
