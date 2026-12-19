export function activate(){}
export async function review(){
 try{
  const opened=await eda.sys_IFrame.openIFrame('/iframe/index.html',980,680,'partcheck-review',{
   title:'PartCheck · 替代料风险评审',maximizeButton:true,minimizeButton:true,grayscaleMask:false
  });
  if(!opened)throw Error('请检查是否已打开评审窗口。');
 }catch(e){eda.sys_Dialog.showInformationMessage(String(e.message||e),'PartCheck','关闭')}
}
