figma.showUI(__html__,{width:1200,height:800});
figma.ui.onmessage = async function (msg) {
  try {
    if(msg.type==='read') {
      const ledger=await figma.clientStorage.getAsync('cashatk-practice');
      figma.ui.postMessage({type:'loaded',ledger:ledger||'[]'});
    }
    if(msg.type==='save') {
      await figma.clientStorage.setAsync('cashatk-practice',msg.ledger);
      figma.ui.postMessage({type:'saved'});
    }
  } catch(e) {
    figma.notify("Cashatk couldn't access plugin storage.",{error:true});
    figma.ui.postMessage({type:'failed'});
  }
};
