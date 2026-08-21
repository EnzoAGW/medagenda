"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Box, Flex, VStack, HStack, Text, Heading, Button, Input, FormControl, FormLabel,
  Alert, AlertIcon, Divider, Badge,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  useDisclosure, useToast,
  Code,
} from "@chakra-ui/react";
import { login, register, forgotPassword, resetPassword } from "@/lib/api";
import { useAuth } from "@/store/auth";

type Mode = "login" | "register";
type ForgotStep = "email" | "token" | "done";

export default function LoginPage() {
  const router = useRouter();
  const setAuth = useAuth((s) => s.setAuth);
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [mode, setMode] = useState<Mode>("login");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // forgot password
  const [forgotStep, setForgotStep] = useState<ForgotStep>("email");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotToken, setForgotToken] = useState("");
  const [demoToken, setDemoToken] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "register") {
        await register(nome, email, senha);
        setMode("login");
        setNome("");
        toast({ title: "Conta criada! Faça login.", status: "success", duration: 3000 });
        return;
      }
      const data = await login(email, senha);
      setAuth(data);
      if (data.role === "medico") router.replace("/medico");
      else if (data.role === "admin") router.replace("/admin");
      else router.replace("/consultas");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Credenciais inválidas.");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotEmail(e: React.FormEvent) {
    e.preventDefault();
    setForgotLoading(true);
    try {
      const res = await forgotPassword(forgotEmail);
      if (res.token) setDemoToken(res.token);
      setForgotStep("token");
    } catch {
      toast({ title: "Erro ao processar solicitação", status: "error" });
    } finally {
      setForgotLoading(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setForgotLoading(true);
    try {
      await resetPassword(forgotToken, novaSenha);
      setForgotStep("done");
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Token inválido", status: "error" });
    } finally {
      setForgotLoading(false);
    }
  }

  function handleForgotClose() {
    onClose();
    setForgotStep("email");
    setForgotEmail("");
    setForgotToken("");
    setDemoToken("");
    setNovaSenha("");
  }

  return (
    <Flex minH="100vh" align="center" justify="center" bg="gray.50" px={4} py={12}>
      <Box w="full" maxW="sm">
        {/* Brand */}
        <VStack mb={8} spacing={2}>
          <Flex w={14} h={14} borderRadius="2xl" bg="brand.50" align="center" justify="center">
            <Text fontSize="2xl">🏥</Text>
          </Flex>
          <Heading size="lg" color="gray.800" letterSpacing="tight">MedAgenda</Heading>
          <Text fontSize="sm" color="gray.500">
            {mode === "login" ? "Entre na sua conta" : "Crie sua conta de paciente"}
          </Text>
        </VStack>

        {/* Card */}
        <Box bg="white" borderRadius="2xl" borderWidth="1px" borderColor="gray.200" boxShadow="sm" p={8}>
          {error && (
            <Alert status="error" borderRadius="xl" mb={5} fontSize="sm">
              <AlertIcon />
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit}>
            <VStack spacing={4}>
              {mode === "register" && (
                <FormControl isRequired>
                  <FormLabel fontSize="sm">Nome completo</FormLabel>
                  <Input
                    placeholder="Seu nome completo"
                    autoComplete="name"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                  />
                </FormControl>
              )}

              <FormControl isRequired>
                <FormLabel fontSize="sm">E-mail</FormLabel>
                <Input
                  type="email"
                  placeholder="seu@email.com"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontSize="sm">Senha</FormLabel>
                <Input
                  type="password"
                  placeholder="••••••••"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                />
              </FormControl>

              {mode === "login" && (
                <Box w="full" textAlign="right" mt={-2}>
                  <Button variant="link" size="sm" colorScheme="brand" onClick={onOpen} fontWeight="normal">
                    Esqueci minha senha
                  </Button>
                </Box>
              )}

              <Button
                type="submit"
                colorScheme="brand"
                size="lg"
                w="full"
                isLoading={loading}
                loadingText="Aguarde..."
              >
                {mode === "login" ? "Entrar" : "Criar conta"}
              </Button>
            </VStack>
          </form>

          <Text mt={5} textAlign="center" fontSize="sm" color="gray.500">
            {mode === "login" ? "Não tem conta?" : "Já tem conta?"}{" "}
            <Button
              variant="link"
              colorScheme="brand"
              fontSize="sm"
              onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}
            >
              {mode === "login" ? "Criar conta" : "Entrar"}
            </Button>
          </Text>
        </Box>

        {/* Demo credentials */}
        <Box mt={5} borderRadius="xl" borderWidth="1px" borderColor="gray.200" bg="white" px={4} py={3}>
          <Text fontSize="xs" fontWeight="bold" textTransform="uppercase" letterSpacing="wider" color="gray.400" mb={2}>
            Credenciais de demo
          </Text>
          <VStack spacing={1.5} align="stretch">
            <CredRow role="Admin"    email="admin@medagenda.dev"  senha="admin123" />
            <CredRow role="Médico"   email="carlos@medagenda.dev" senha="med123"   />
            <CredRow role="Paciente" email="maria@email.com"      senha="pac123"   />
          </VStack>
        </Box>
      </Box>

      {/* Modal — Recuperação de senha */}
      <Modal isOpen={isOpen} onClose={handleForgotClose} size="md" isCentered>
        <ModalOverlay />
        <ModalContent borderRadius="2xl">
          <ModalHeader>Recuperar senha</ModalHeader>
          <ModalCloseButton />

          <ModalBody pb={2}>
            {forgotStep === "email" && (
              <form id="forgot-email-form" onSubmit={handleForgotEmail}>
                <VStack spacing={4}>
                  <Alert status="info" borderRadius="xl" fontSize="sm">
                    <AlertIcon />
                    Em produção, um e-mail seria enviado. Aqui o token aparece na tela para fins de demonstração.
                  </Alert>
                  <FormControl isRequired>
                    <FormLabel fontSize="sm">E-mail cadastrado</FormLabel>
                    <Input
                      type="email"
                      placeholder="seu@email.com"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                    />
                  </FormControl>
                </VStack>
              </form>
            )}

            {forgotStep === "token" && (
              <form id="forgot-token-form" onSubmit={handleResetPassword}>
                <VStack spacing={4}>
                  {demoToken && (
                    <Alert status="success" borderRadius="xl" fontSize="sm" flexDirection="column" alignItems="flex-start" gap={2}>
                      <HStack><AlertIcon />Token gerado (demo)</HStack>
                      <Code fontSize="lg" fontWeight="bold" colorScheme="green" px={3} py={1} borderRadius="lg">
                        {demoToken}
                      </Code>
                      <Text fontSize="xs" color="gray.500">Expira em 15 minutos. Em produção seria enviado por e-mail.</Text>
                    </Alert>
                  )}
                  <FormControl isRequired>
                    <FormLabel fontSize="sm">Token recebido</FormLabel>
                    <Input
                      placeholder="Cole o token aqui"
                      fontFamily="mono"
                      textTransform="uppercase"
                      value={forgotToken}
                      onChange={(e) => setForgotToken(e.target.value)}
                    />
                  </FormControl>
                  <FormControl isRequired>
                    <FormLabel fontSize="sm">Nova senha</FormLabel>
                    <Input
                      type="password"
                      placeholder="Mínimo 6 caracteres"
                      value={novaSenha}
                      onChange={(e) => setNovaSenha(e.target.value)}
                      minLength={6}
                    />
                  </FormControl>
                </VStack>
              </form>
            )}

            {forgotStep === "done" && (
              <VStack py={4} spacing={3}>
                <Text fontSize="3xl">✅</Text>
                <Text fontWeight="semibold" color="gray.800">Senha redefinida com sucesso!</Text>
                <Text fontSize="sm" color="gray.500" textAlign="center">Agora você pode entrar com a nova senha.</Text>
              </VStack>
            )}
          </ModalBody>

          <ModalFooter gap={3}>
            {forgotStep === "done" ? (
              <Button colorScheme="brand" w="full" onClick={handleForgotClose}>
                Voltar ao login
              </Button>
            ) : (
              <>
                <Button variant="ghost" colorScheme="gray" onClick={handleForgotClose}>Cancelar</Button>
                <Button
                  colorScheme="brand"
                  form={forgotStep === "email" ? "forgot-email-form" : "forgot-token-form"}
                  type="submit"
                  isLoading={forgotLoading}
                >
                  {forgotStep === "email" ? "Gerar token" : "Redefinir senha"}
                </Button>
              </>
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Flex>
  );
}

function CredRow({ role, email, senha }: { role: string; email: string; senha: string }) {
  return (
    <HStack justify="space-between" fontSize="xs">
      <Text fontWeight="medium" color="gray.700">{role}</Text>
      <Text color="gray.500" fontFamily="mono">{email} / {senha}</Text>
    </HStack>
  );
}
