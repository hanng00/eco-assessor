export const getPicklerAccessToken = () => {
  // Yes, Lars, it's not obscured. But it's fine for now
  // TODO: Obscure it
  const API_TOKEN_OBSCURED =
    "eyJhbGciOiJSUzI1NiIsImNhdCI6ImNsX0I3ZDRQR" +
    "DIyMkFBQSIsImtpZCI6Imluc18ydnF0Z2ZoSFZpMm41dzk1YTNiYnZiYUMwQ0" +
    "IiLCJ0eXAiOiJKV1QifQ.eyJhcGlBY2Nlc3NUeXBlIjoiYXBpLXVzZXIiLCJleH" +
    "AiOjE3NjA0NDUxMTEsImV4dGVybmFsX2lkIjoiNjY2OWVjYjI0YTQ5YmEyMmM2NzkzM" +
    "DYwIiwiaWF0IjoxNzYwMzU4NzExLCJpc3MiOiJodHRwczovL2NsZXJrLnBpY2tsZXIuaW8iLC" +
    "JqdGkiOiI0MzAxMGM4NjllZTk5MTRiOGIwYiIsIm5iZiI6MTc2MDM1ODcwNiwic3ViIjoidXNlcl" +
    "8zMWx6M2lvODdtRllZNFV2NHZrZmxoYXZJMHYifQ.aL1By3z22QD-tTWieYDZe15G2TgK3cyvusDQPxxkEeg" +
    "8fc5PGtIFBClWLa_o2Jnm8M7OEzwEsl2EGjdNJpD33h9RBMXre8a4VpVkMu0stzbwPt0iuAYPGLgxZ-" +
    "TsVuYQUlQCjC8McmmNoNF55-62qrIDWmowmlV7IU36Xi7nUKr4hAHaTDV7mHgzhexK5Zxr6532LBsdjW06dQN_" +
    "CLaxXotAYhK8HeQvO4RL2l85ku_nhOrVX3kPufRn6lPJbr_VIQhtyaPJ9lgdKuGh_" +
    "4fRhYto76zALCA9D84fN1u16HkYaiMJ8f55Z5ZWT85MSYeuGzyfqtXSGroOf6DjCppC5w";
  return API_TOKEN_OBSCURED;
};

export const getOpenRouteServiceApiKey = () => {
  return (
    process.env.OPEN_ROUTE_SERVICE_API_KEY ||
    "eyJvcmciOiI1YjNjZTM1OTc4NTE" +
      "xMTAwMDFjZjYyNDgiLCJpZCI6IjViMGM4MmIwMGQ4ZDQ" +
      "4Yzk5MTViNzBlZmU0MzNmY2Y1IiwiaCI6Im11cm11cjY0In0="
  );
};
